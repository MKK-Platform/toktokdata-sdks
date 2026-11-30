# @toktokdata.live/sdk

Official JavaScript / TypeScript client for the [toktokdata.live](https://toktokdata.live) API:
official TikTok LIVE rankings, creators, recorded LIVE sessions, gifts, gifters, agencies, trends,
alerts and exports.

- Zero runtime dependencies, uses the global `fetch` (Node 20+, Deno, Bun, Cloudflare Workers and other edge runtimes).
- ESM and CommonJS builds, TypeScript types included.
- Retries, `Retry-After`, 202 "still collecting" waiting, cursor pagination and webhook verification built in.

> **Keep your API key on a server.** Do not ship it in browser or mobile code: anyone who can read
> the bundle can spend your workspace's credits. Call the API from your backend (or an edge function)
> and pass the results to the browser.

## Install

```bash
npm install @toktokdata.live/sdk
```

## Quickstart

Create a key in the dashboard (**Settings → API keys**). Keys look like `ttk_live_<id>_<secret>`.

```ts
import { TokTokData } from "@toktokdata.live/sdk";

const client = new TokTokData(); // reads TOKTOKDATA_API_KEY from the environment

const { data, provenance } = await client.rankings.official("hourly", { region: "VN", limit: 10 });
if (data.board.publishable) {
  for (const entry of data.board.entries) {
    console.log(entry.rank, entry.masked ? "(masked)" : entry.uniqueId, entry.score);
  }
}
console.log(provenance.sourceKind, provenance.observedAt);
```

CommonJS works too: `const { TokTokData } = require("@toktokdata.live/sdk");`

### Options

| Option | Default | |
|---|---|---|
| `apiKey` | `TOKTOKDATA_API_KEY` | Missing key throws `TokTokDataError` with code `missing_api_key`. |
| `baseUrl` | `TOKTOKDATA_BASE_URL`, else `https://api.toktokdata.live` | |
| `timeoutMs` | `30000` | Per request. |
| `maxRetries` | `2` | See [Retries](#retries). |
| `pendingTimeoutMs` | `180000` | How long 202-aware methods wait. |
| `fetch` | global `fetch` | Inject your own (proxies, tests). |

Reads return the JSON body unchanged: `{ data, provenance }`. `provenance` says how fresh and complete
the data is and whether a number is TikTok's own (`sourceKind: "official"`) or computed by
toktokdata.live (`"derived"`). Treat a missing number as unknown, not 0.

## Resources

Path parameters are positional; query parameters go in one options object. `undefined` options are
left out of the query string, booleans are sent as `true`/`false`. Creator handles may start with `@`
(it is dropped).

### rankings (`rank:read`)

```ts
await client.rankings.official("daily", { region: "VN", period: "current", limit: 50, liveOnly: true, leagueTier: "A1" });
await client.rankings.regions();
await client.rankings.history("daily", { region: "VN", limit: 24 });
await client.rankings.dayBars({ region: "VN", board: "daily", days: 30 });
await client.rankings.masked(entry.maskedRef!); // LIVE totals of a masked row
```

Board keys: `daily`, `hourly`, `popular_live`, `gaming_daily`, `gaming_weekly`, `shopping_daily`,
`shopping_weekly` (needs `shop:read`), `league_a1` … `league_d5`.

### creators (`creator:read`; `gifters` needs `gifter:read`, `videos` needs `content:read`)

```ts
await client.creators.search({ q: "linh", limit: 20 });
await client.creators.get("linh.live");                 // waits while the profile is looked up (202)
await client.creators.analysis("linh.live");
await client.creators.changes("linh.live", { limit: 50 });
await client.creators.followers("linh.live", { limit: 100 });
await client.creators.following("linh.live", { cursor });
await client.creators.gifters("linh.live", { window: "30d", limit: 20 });
await client.creators.insights("linh.live");
await client.creators.videos("linh.live");
```

### agencies (`creator:read`)

```ts
await client.agencies.list({ q: "star", region: "VN", publicOnly: true, sort: "revenue", limit: 50, offset: 0 });
await client.agencies.get("7012345678901234567");
await client.agencies.stats({ region: "VN" }); // counts, size and revenue bands
```

### insights (`creator:read`)

```ts
await client.insights.bestTime({ region: "VN" });
await client.insights.presence({ region: "VN", hours: 48 });
```

### videos (`content:read`)

```ts
await client.videos.get("7400000000000000001");
await client.videos.comments("7400000000000000001", { parentCommentId, limit: 50 }); // 202 aware
```

### trends (`trend:read`), gifts (`live:read`), gifters (`gifter:read`)

```ts
const trends = await client.trends.list({ region: "US", type: "hashtag" });
for (const t of trends.data.trends) console.log(t.rank, t.title, t.status, t.category, t.videoChange7d);
await client.trends.get("hashtag", "SEAGames31", { region: "VN" }); // 90-day history, sample videos ("#" is dropped)
await client.gifts.list({ q: "rose", minCoins: 1, maxCoins: 100, region: "VN", sort: "coins", limit: 100 });
await client.gifters.list({ window: "7d", segment: "whale", region: "VN", limit: 50 });
await client.gifters.get("6987001122334455667", { window: "30d" }); // one gifter in depth (id or handle)
```

A trend's `status` is its lifecycle on TikTok's Discover list: `new` (listed at most 7 days), `rising`,
`steady`, `falling`, `cooling` (still listed, newest sample video older than 90 days), or `dropped`
(`trends.get` only, `onList: false`). `trends.list` puts the trends that left the list in the last
7 days under `data.dropped`.

### live (`live:read`; `playback` needs `live:stream`)

```ts
await client.live.sessions({ creatorUniqueId: "linh.live", limit: 50 });
await client.live.sessions({ scope: "7d", status: "ended", minDiamonds: 1000, sort: "diamonds", order: "desc" });
await client.live.sessions({ scope: "range", from: "2026-11-01", to: "2026-11-07", q: "linh" }); // local days, both included
const { data: byCreator } = await client.live.creators({ scope: "30d", sort: "sessions" }); // LIVE history by creator
for (const row of byCreator.items) console.log(row.handle, row.isLive, row.sessions, row.liveSeconds, row.diamonds);
await client.live.session(sessionId);
await client.live.timeline(sessionId);
await client.live.compare([idA, idB]);                    // 2 to 4 ids
await client.live.performance("linh.live", { limit: 50 });
await client.live.refresh("linh.live");                   // POST, returns { queued, jobId }; free, 10 a minute
await client.live.playback("linh.live");                  // signed HLS/FLV URL, 202 aware; 1,250 credits per new lookup
const chat = await client.live.comments("linh.live");     // free; poll with { after: chat.cursor }
```

`sessions` and `creators` share the history filters: `scope` (`1h`, `today`, `7d`, `30d`, `all`, or
`range` with `from` + `to`: local days `YYYY-MM-DD` of the workspace time zone, both included, or ISO
8601 instants / `Date`s, `to` excluded; no scope: the whole history window), `creatorUniqueId`, `q`
(part of a handle), `status` (`live` or `ended`), `minDuration` (seconds), `minDiamonds`, `sort` and
`order`. Sessions sort by `started` (default), `duration`, `diamonds`, `peak` or `gifts`, and
`sort` / `order` hold across pages; creators sort by `diamonds` (default), `duration`, `sessions`,
`peak`, `gifts` or `started` (the last session). A session counts in the range it started in.

`playback` (`live:stream`) returns a signed, expiring HLS/FLV URL your player loads straight from
TikTok's CDN. A lookup that makes TikTok resolve the room costs `live-playback` (1,250 credits),
whatever it finds; an answer from a recent lookup of the same room (`cached: true`, the poll after a
202) is a cached read. A workspace starts at most 2 / 5 / 10 / 20 new lookups a minute (Free /
Starter / Pro / Agency), API keys and dashboard together; past that it answers
`429 live_playback_limit_exceeded` with `Retry-After`. Check whether the creator is live first
(`live.creator`). `refresh` is free and limited to 10 requests a minute per user.

The watchlist board, a creator's LIVE page and its PK battles (`live:read`; the gift breakdowns need
`gifter:read`). Creators the workspace does not follow answer 404.

```ts
await client.live.board({ scope: "today", rosterStatus: "active", group: groupId }); // scope: today | 7d | 30d
await client.live.creator("linh.live", { scope: "live" });          // live | 1h | today | 7d | 30d | all
await client.live.creator("linh.live", { from: new Date(Date.now() - 6 * 3600_000), to: new Date() }); // custom range
const { data } = await client.live.battles("linh.live", { scope: "7d" });
console.log(data.record, data.current?.teams.map((t) => [t.teamId, t.score]));
await client.live.battle("linh.live", data.battles[0]!.battleId); // score timeline, lead changes, donors
await client.live.rivals("linh.live");                            // default scope 30d
await client.live.gifterGifts("linh.live", gifterId, { scope: "30d", limit: 100 }); // paged
await client.live.giftSenders("linh.live", "5655", { scope: "today" });           // paged
```

`from` and `to` (ISO 8601 strings or `Date`s, sent as UTC ISO) replace `scope` and go together.

### alerts (`webhook:manage`, free)

```ts
const { rule, webhookSecrets } = await client.alerts.createRule({
  name: "Envelopes from Linh",
  creatorUniqueId: "linh.live",
  eventTypes: ["envelope"],
  minDiamondCount: 100,
  channels: [{ channelType: "webhook", target: "https://example.com/hooks/toktokdata" }],
});
// diamond_spike: the last hour reached 3x the creator's typical diamonds per hour (checked every 5 min while LIVE).
await client.alerts.createRule({ name: "Spikes", scope: "watchlist", eventTypes: ["diamond_spike"] });
// trend_new: a hashtag or sound entered the Discover list of `region` (scope "any"; not included in "*").
await client.alerts.createRule({ name: "New VN trends", scope: "any", region: "VN", eventTypes: ["trend_new"] });
await client.alerts.listRules();
await client.alerts.updateRule(rule.id, { enabled: false });
await client.alerts.testRule(rule.id);
await client.alerts.fires({ ruleId: rule.id, limit: 50 });
await client.alerts.deliveries({ status: "failed" });
await client.alerts.stats();
await client.alerts.deleteRule(rule.id);
```

### exports (`export` plus the dataset's read scope)

Creating an export needs `export` and the scope that reads the same data: `live:read` for
`live_sessions`, `rank:read` for `rankings` (plus `shop:read` for a shopping board), `gifter:read` for
`gifters` (Pro plan), `trend:read` for `trends`. Without it: `403 insufficient_scope`, and
`error.requiredScope` names the missing scope. `watchlist` and `recruit_pipeline` export from
signed-in sessions only.

```ts
let job = await client.exports.create({ dataset: "live_sessions", format: "csv", rangeDays: 30 });
job = await client.exports.waitUntilReady(job.id);       // polls every 2 s, up to 300 s
if (job.status === "ready") {
  const csv = await client.exports.download(job.id);                    // string
  const xlsx = await client.exports.download(job.id, { as: "bytes" });  // Uint8Array
}
await client.exports.create({ dataset: "rankings", board: "daily", region: "VN", format: "csv" }); // + rank:read
await client.exports.create({ dataset: "trends", region: "US", format: "xlsx" });                  // + trend:read
await client.exports.list();
```

`waitUntilReady` returns the job when it is `ready` or `failed` (check `job.status`) and throws
`PendingTimeoutError` if it is still pending after `timeoutMs`.

### account (`keys:manage`, free)

```ts
await client.account.entitlements();                 // plan, limits, credits.remaining, credits.resetAt
await client.account.usage({ period: "2026-11-01" }); // credits spent per operation
```

Anything not wrapped yet: `await client.request("GET", "/v1/...", { query, body })` (same auth,
retries and errors).

## Errors

Every failure is a `TokTokDataError`:

| Field | |
|---|---|
| `status` | HTTP status, `0` for network errors / timeouts |
| `code` | e.g. `insufficient_scope`, `module_not_entitled`, `history_window_exceeded`, `credit_cap_exceeded`, `rate_limited`, `account_suspended`, `http_error` (non-JSON body), `network_error`, `timeout` |
| `message`, `requestId` | Quote `requestId` to support |
| `retryable` | Retrying later can succeed |
| `retryAfter` | Seconds from `Retry-After` |
| `requiredScope` | On `insufficient_scope`: the scope the key needs (`rank:read`, ...), from `details.requiredScope` |
| `details` | The whole error envelope (`resetAt` on 402, `historyWindowDays` and `requiredTier` on `history_window_exceeded`) |

Helpers:

| Helper | When |
|---|---|
| `isUnauthorized` | 401: missing or unknown key, or the account is suspended (`account_suspended`) or deleted (`account_deleted`) |
| `isPaymentRequired` | 402: out of credits (`credit_cap_exceeded`) |
| `isForbidden` | 403, any reason |
| `isPlanLimit` | 403 because of the plan: `module_not_entitled` or `history_window_exceeded` (upgrade, do not retry) |
| `isNotFound` | 404 |
| `isRateLimited` | 429: `request_interval_exceeded`, per second / minute / day, or `live_playback_limit_exceeded` |

```ts
import { TokTokDataError } from "@toktokdata.live/sdk";

try {
  await client.live.session(sessionId);
} catch (error) {
  if (error instanceof TokTokDataError) {
    if (error.isPaymentRequired) console.log("Out of credits until", error.details?.resetAt);
    else if (error.code === "history_window_exceeded")
      console.log(`Older than ${error.details?.historyWindowDays} days; needs the ${error.details?.requiredTier} plan`);
    else if (error.isPlanLimit) console.log("Not in this plan:", error.message);
    else if (error.isForbidden) console.log("Missing scope:", error.requiredScope ?? error.message);
    else if (error.isRateLimited) console.log("Retry in", error.retryAfter, "s");
    else throw error;
  }
}
```

### Plan limits in successful answers

Plan limits are not always errors. Lists stop at the plan's history window (Free 7 days, Starter 90,
Pro 180, Agency unlimited). A table reserved for a higher tier (gifters below Pro, for
example) returns its first rows with a `teaser` block, `null` when you see every row:

```ts
const { data } = await client.gifters.list();
if (data.teaser) console.log(`${data.teaser.rows} of ${data.teaser.total} rows; ${data.teaser.requiredTier} shows all`);
```

The same block is `data.teaser` on `creators.gifters`, `live.gifterGifts` and `live.giftSenders`, and
`data.giftersTeaser` on `live.creator`; `gifterAccess` (`full`, `teaser`, `locked`) says the same on
`live.board` and `live.battle`.

## Retries

`maxRetries` (default 2) extra attempts:

- `429` is retried for every method (the limiter answers before the request runs), except
  `daily_quota_exceeded`.
- Network errors, timeouts and `5xx` (when the envelope says `retryable: true` or there is no envelope)
  are retried for `GET` only.
- `402` and other `4xx` are never retried.

The client waits `Retry-After` seconds when present (capped at 60 s), else 0.5 s, 1 s, 2 s … with jitter.

Free, Starter and Pro also allow only one request every 30, 15 or 7 seconds per workspace (all its keys together; Agency has no gap): a request sooner answers `429 request_interval_exceeded` with `Retry-After` (the seconds left) and `X-RateLimit-Interval`. With the default
`maxRetries` a second call inside the gap therefore waits up to 30 s and then succeeds; set
`maxRetries: 0` to get the `429` instead. The same holds for `live_playback_limit_exceeded`
(`Retry-After` up to 60 s).

## 202: data still being collected

`creators.get`, `creators.followers`, `creators.following`, `videos.comments` and `live.playback` may
answer `202 { status: "resolving" | "saturated", jobId, retryAfterSeconds }` while toktokdata.live
reads TikTok. By default these methods wait `retryAfterSeconds` (1–120 s) and ask again until the data
arrives, up to `pendingTimeoutMs` (180 s), then throw `PendingTimeoutError` (a `TokTokDataError` with
`jobId`, `pendingStatus` and `retryAfterSeconds`). A 202 is never billed beyond a cached read.

```ts
import { isPending } from "@toktokdata.live/sdk";

const profile = await client.creators.get("new.creator", { maxWaitMs: 30_000 }); // shorter budget
const maybe = await client.creators.get("new.creator", { wait: false });        // opt out
if (isPending(maybe)) console.log("ask again in", maybe.retryAfterSeconds, "s");
```

## Pagination

Cursor lists return `data.nextCursor` (`null` on the last page). Iterators yield whole pages:

```ts
for await (const page of client.live.iterSessions({ limit: 100 })) {
  for (const session of page.data.items) console.log(session.id, session.totalGiftDiamonds);
}

// Any cursor list, with a page cap:
for await (const page of client.paginate((p) => client.creators.followers("linh.live", p), { limit: 100 }, { maxPages: 5 })) {
  console.log(page.data.entries.length);
}
```

Built-in iterators: `rankings.iterHistory`, `creators.iterFollowers`, `creators.iterFollowing`,
`videos.iterComments`, `live.iterSessions`, `live.iterPerformance`, `live.iterGifterGifts`,
`live.iterGiftSenders`.

## Rate-limit info

`client.lastRateLimit` holds the last response's `X-RateLimit-*` headers:

```ts
await client.rankings.regions();
console.log(client.lastRateLimit);
// { limit, remaining, minuteLimit, minuteRemaining, dailyLimit, dailyRemaining, interval }
// interval: the plan's gap between two requests in seconds (absent on Agency)
```

## Webhooks

Alert webhooks carry `x-toktokdata-signature: sha256=<hex>` (HMAC-SHA256 of
`"<x-toktokdata-timestamp>.<raw body>"` with the channel's signing secret, returned once by
`createRule` in `webhookSecrets`). Verify with the raw body, before any JSON parsing:

```ts
import express from "express";
import { verifyWebhook, WebhookVerificationError } from "@toktokdata.live/sdk/webhooks";

app.post("/hooks/toktokdata", express.raw({ type: "application/json" }), (req, res) => {
  try {
    const payload = verifyWebhook(req.body, req.headers, process.env.TOKTOKDATA_WEBHOOK_SECRET!);
    console.log(payload.alertId, payload.event);
    res.sendStatus(204);
  } catch (error) {
    if (error instanceof WebhookVerificationError) return res.status(400).send(error.code);
    throw error;
  }
});
```

Timestamps more than 300 s from now are rejected (`{ toleranceSeconds }` to change). Error codes:
`webhook_missing_header`, `webhook_invalid_timestamp`, `webhook_timestamp_expired`,
`webhook_invalid_signature`, `webhook_invalid_json`. `@toktokdata.live/sdk/webhooks` uses `node:crypto`
(Node, Bun, Deno); the main entry has no Node imports.

## License

MIT
