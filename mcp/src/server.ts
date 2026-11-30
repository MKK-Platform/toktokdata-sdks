import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { DEFAULT_BASE_URL, PendingTimeoutError, TokTokData, TokTokDataError } from "@toktokdata.live/sdk";
import { TOOLS, describeTool, type ToolDef } from "./tools.js";
import { VERSION } from "./version.js";

export const DEFAULT_MAX_WAIT_SECONDS = 40;

export interface ServerOptions {
  /** A ready client, or a factory called on the first tool call (default: `new TokTokData()` from env). */
  client?: TokTokData | (() => TokTokData);
  /** How long 202-aware tools wait for fresh data, in seconds (default 40). */
  maxWaitSeconds?: number;
}

const INSTRUCTIONS =
  "Read-only access to the toktokdata.live API: official TikTok LIVE rankings, creator profiles and follow graph, " +
  "recorded LIVE sessions and LIVE history by creator, the watchlist live board, creator LIVE pages, PK battles and rivals, gifts, gifters, " +
  "agencies, trends and the account's credit usage. Every answer carries " +
  "`provenance`: `sourceKind` says whether a number is TikTok's own (`official`) or computed by toktokdata.live " +
  "(`derived`), `coverageStatus` how complete it is. Treat a missing number as unknown, not 0. Plan limits come " +
  "back as data: lists stop at the plan's history window, and a table reserved for a higher tier returns its first " +
  "rows with a `teaser` block (`rows`, `total`, `requiredTier`). Free, Starter and Pro plans allow one request " +
  "every 30, 15 or 7 seconds (Agency has no gap): space tool calls out. Most tools cost " +
  "credits; `account_entitlements` and `account_usage` are free and show the plan, its limits and the remaining balance.";

const text = (value: string, isError = false): CallToolResult => ({
  content: [{ type: "text", text: value }],
  ...(isError ? { isError: true } : {}),
});

function seconds(value: number | undefined): string {
  return value === undefined ? "a little while" : `${Math.max(1, Math.ceil(value))} s`;
}

/** Turns any failure into a short, actionable tool result for the model (and the person reading it). */
export function errorResult(
  error: unknown,
  tool: Pick<ToolDef, "name" | "scope"> & { scopes?: string[] },
  baseUrl?: string,
): CallToolResult {
  if (error instanceof PendingTimeoutError) {
    return text(
      `toktokdata.live is still collecting this data (status ${error.pendingStatus ?? "resolving"}` +
        `${error.jobId ? `, job ${error.jobId}` : ""}). Call ${tool.name} again in ${seconds(error.retryAfterSeconds)}.`,
    );
  }
  if (!(error instanceof TokTokDataError)) {
    const message = error instanceof Error ? error.message : String(error);
    return text(`${tool.name} failed: ${message}`, true);
  }
  const ref = error.requestId ? ` (request ${error.requestId})` : "";
  const detail = error.message ? ` ${error.message.trim().replace(/\.?$/, ".")}` : "";
  switch (true) {
    case error.code === "missing_api_key":
      return text(
        "TOKTOKDATA_API_KEY is not set for the toktokdata MCP server. Create a key in the toktokdata.live dashboard " +
          "(Settings → API keys) and add it to the server's env in your MCP client config, then restart the server.",
        true,
      );
    case error.status === 401 && error.code === "account_suspended":
      return text(
        `The toktokdata.live account behind this API key is suspended (401 account_suspended).${detail} Sign in to the ` +
          `toktokdata.live dashboard (billing or support) to reactivate it; every call fails until then.${ref}`,
        true,
      );
    case error.status === 401 && error.code === "account_deleted":
      return text(
        `The toktokdata.live account behind this API key was deleted (401 account_deleted).${detail} Create a key in an ` +
          `active workspace and set it as TOKTOKDATA_API_KEY.${ref}`,
        true,
      );
    case error.status === 401:
      return text(
        `The toktokdata.live API key was rejected (401 ${error.code}).${detail} Check TOKTOKDATA_API_KEY: it must be ` +
          `an active key (ttk_live_...).${ref}`,
        true,
      );
    case error.status === 402: {
      const resetAt = typeof error.details?.resetAt === "string" ? ` Credits reset at ${error.details.resetAt}.` : "";
      return text(
        `The workspace is out of credits (402 ${error.code}).${resetAt} Top up credits or upgrade the plan in the ` +
          `toktokdata.live dashboard; retrying will not help until then.${ref}`,
        true,
      );
    }
    case error.status === 403 && error.code === "history_window_exceeded": {
      const days = error.details?.historyWindowDays;
      const window =
        typeof days === "number" ? `the plan's ${days}-day history window` : "the plan's history window";
      const tier = typeof error.details?.requiredTier === "string" ? error.details.requiredTier : undefined;
      return text(
        `This data is older than ${window} (403 history_window_exceeded).${detail} ` +
          `${tier ? `The ${tier} plan's window reaches it: upgrade` : "Upgrade the plan"} to read it, or ask for ` +
          `something more recent. Retrying will not help.${ref}`,
        true,
      );
    }
    case error.status === 403 && error.code === "module_not_entitled": {
      const tier = typeof error.details?.requiredTier === "string" ? ` (needs ${error.details.requiredTier})` : "";
      return text(
        `The workspace's plan does not include this feature (403 module_not_entitled).${detail} Upgrade the plan` +
          `${tier} to use ${tool.name}.${ref}`,
        true,
      );
    }
    case error.status === 403: {
      // The API names the missing scope in `requiredScope`; fall back to what the tool needs.
      const scopes = error.requiredScope ? [error.requiredScope] : tool.scopes?.length ? tool.scopes : [tool.scope];
      const named = `${scopes.map((s) => `\`${s}\``).join(" and ")} scope${scopes.length > 1 ? "s" : ""}`;
      return text(
        `The API key lacks the ${named} that ${tool.name} needs (403 ${error.code}).${detail} Create ` +
          `or edit a key with the ${named} in the toktokdata.live dashboard.${ref}`,
        true,
      );
    }
    case error.status === 404:
      return text(`Not found (404 ${error.code}).${detail}${ref}`, true);
    case error.status === 429 && error.code === "daily_quota_exceeded":
      return text(
        `The daily request quota of this workspace is used up (429 daily_quota_exceeded).${detail}` +
          `${error.retryAfter !== undefined ? ` Retry in ${seconds(error.retryAfter)}.` : " Retry tomorrow."}${ref}`,
        true,
      );
    case error.status === 429 && error.code === "request_interval_exceeded":
      return text(
        `This workspace's plan allows one API request every few seconds and the gap is not over yet ` +
          `(429 request_interval_exceeded).${detail} Retry in ${seconds(error.retryAfter ?? 1)}, and space calls ` +
          `out; a higher plan has a shorter gap (Agency none).${ref}`,
        true,
      );
    case error.status === 429:
      return text(
        `Rate limited by toktokdata.live (429 ${error.code}). Retry in ${seconds(error.retryAfter ?? 1)}.${ref}`,
        true,
      );
    case error.status === 400:
      return text(`Invalid request (400 ${error.code}).${detail}${ref}`, true);
    case error.status === 0:
      return text(
        `Could not reach ${baseUrl ?? "the toktokdata.live API"} (${error.code}).${detail} Check the network or ` +
          "TOKTOKDATA_BASE_URL.",
        true,
      );
    default:
      return text(
        `toktokdata.live answered ${error.status} ${error.code}.${detail}` +
          `${error.retryable ? ` This is temporary: retry in ${seconds(error.retryAfter ?? 5)}.` : ""}${ref}`,
        true,
      );
  }
}

/** Builds the MCP server with every read-only tool registered. Connect it to a transport to serve. */
export function createServer(options: ServerOptions = {}): McpServer {
  const maxWaitSeconds = options.maxWaitSeconds ?? DEFAULT_MAX_WAIT_SECONDS;
  let client: TokTokData | undefined = options.client instanceof TokTokData ? options.client : undefined;
  const factory = typeof options.client === "function" ? options.client : () => new TokTokData();
  const getClient = () => (client ??= factory());

  const server = new McpServer({ name: "toktokdata", version: VERSION }, { instructions: INSTRUCTIONS });

  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: describeTool(tool, maxWaitSeconds),
        inputSchema: tool.input,
        annotations: { title: tool.title, readOnlyHint: true, openWorldHint: true },
      },
      async (args: Record<string, unknown>) => {
        let baseUrl: string | undefined;
        try {
          const c = getClient();
          baseUrl = c.baseUrl;
          const result = await tool.run(c, args, { maxWaitMs: maxWaitSeconds * 1000 });
          return text(result === undefined ? "null" : JSON.stringify(result));
        } catch (error) {
          const scopes = tool.scopesFor?.(args);
          return errorResult(error, scopes ? { ...tool, scopes } : tool, baseUrl ?? DEFAULT_BASE_URL);
        }
      },
    );
  }
  return server;
}
