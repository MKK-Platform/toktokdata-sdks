import { pathSegment, type Transport, type WaitOptions } from "./http.js";
import { paginate, type PaginateOptions } from "./pagination.js";
import type {
  AlertRule,
  AlertRuleCreateInput,
  AlertRuleInput,
  ApiResponse,
  BattleDetail,
  BattlesData,
  BoardKey,
  BoardScope,
  CreatorData,
  CreatorLiveData,
  ExportDataset,
  ExportJob,
  FollowPageData,
  GifterGiftsData,
  GifterListData,
  GiftSendersData,
  JsonObject,
  LiveBoardData,
  LiveComments,
  LiveCreatorsData,
  LiveCreatorsSort,
  LiveHistoryScope,
  LivePerformanceData,
  LiveScope,
  LiveSessionStatus,
  LiveSessionsData,
  LiveSessionsSort,
  OfficialBoardData,
  PendingResponse,
  RankingHistoryData,
  RivalsData,
  RosterStatus,
  SortOrder,
  TrendDetail,
  TrendsData,
  Usage,
  VideoCommentsData,
} from "./types.js";
import { PendingTimeoutError } from "./errors.js";
import { sleep, parseRetryAfter } from "./http.js";

/** A 202-aware method's result: with `wait: false` the 202 body may come back instead. */
export type Waited<T, W extends boolean> = [W] extends [false] ? T | PendingResponse : T;

/** True when a 202-aware method returned the "not ready yet" body (only with `wait: false`). */
export function isPending(value: unknown): value is PendingResponse {
  if (typeof value !== "object" || value === null || "data" in value) return false;
  const status = (value as { status?: unknown }).status;
  return status === "resolving" || status === "saturated";
}

const handle = (uid: string) => pathSegment(uid, { stripAt: true });
const id = (value: string) => pathSegment(value);

// ---------------------------------------------------------------- rankings

export interface OfficialParams {
  /** ISO 3166-1 alpha-2 region (default `VN`). */
  region?: string;
  /** `current` (running period, default) or `history` (last completed one). */
  period?: "current" | "history";
  /** 1–200 (default 200). */
  limit?: number;
  /** Only creators live right now. */
  liveOnly?: boolean;
  /** League tier filter, `A1` … `D5`. */
  leagueTier?: string;
}

export interface HistoryParams {
  region?: string;
  cursor?: string | null;
  /** Periods per page, 1–24 (default 24). */
  limit?: number;
  leagueTier?: string;
}

export interface DayBarsParams {
  region?: string;
  /** `daily` (default) or a league board. */
  board?: BoardKey;
  /** Days back, up to 90 (default 30). */
  days?: number;
}

export class Rankings {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/rankings/official`: one official board for one region. Scope `rank:read`. */
  official(board: BoardKey, params: OfficialParams = {}): Promise<ApiResponse<OfficialBoardData>> {
    return this.t.request("GET", "/v1/rankings/official", { query: { board, ...params } });
  }

  /** `GET /v1/rankings/regions`: regions that currently have observed boards. */
  regions(): Promise<ApiResponse<{ regions: JsonObject[]; [key: string]: unknown }>> {
    return this.t.request("GET", "/v1/rankings/regions");
  }

  /** `GET /v1/rankings/history`: completed periods of a board, newest first (paged). */
  history(board: BoardKey, params: HistoryParams = {}): Promise<ApiResponse<RankingHistoryData>> {
    return this.t.request("GET", "/v1/rankings/history", { query: { board, ...params } });
  }

  /** Iterates over every page of {@link history}. */
  iterHistory(board: BoardKey, params: HistoryParams = {}, options?: PaginateOptions) {
    return paginate((p: HistoryParams) => this.history(board, p), params, options);
  }

  /** `GET /v1/rankings/day-bars`: per board day, how many creators and the score bar to make it. */
  dayBars(params: DayBarsParams = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/rankings/day-bars", { query: { ...params } });
  }

  /** `GET /v1/rankings/masked/{ref}`: 30-day LIVE totals of a masked board row. */
  masked(ref: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/rankings/masked/${id(ref)}`);
  }
}

// ---------------------------------------------------------------- creators

export interface CursorParams {
  cursor?: string | null;
  limit?: number;
}

export class Creators {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/creators`: search stored creators by handle or display name. */
  search(params: { q?: string; limit?: number } = {}): Promise<ApiResponse<{ items?: JsonObject[]; [key: string]: unknown }>> {
    return this.t.request("GET", "/v1/creators", { query: { ...params } });
  }

  /** `GET /v1/creators/{uid}`: stored profile; waits while it is being looked up (202). */
  get<W extends boolean = true>(uid: string, options: WaitOptions<W> = {}): Promise<Waited<ApiResponse<CreatorData>, W>> {
    return this.t.getWaiting(`/v1/creators/${handle(uid)}`, undefined, options);
  }

  /** `GET /v1/creators/{uid}/analysis`: engagement report computed from the stored videos. */
  analysis(uid: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/analysis`);
  }

  /** `GET /v1/creators/{uid}/changes`: handle, name, bio and verification changes. */
  changes(uid: string, params: { limit?: number } = {}): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/changes`, { query: { ...params } });
  }

  /** `GET /v1/creators/{uid}/followers` (paged, 202 aware). */
  followers<W extends boolean = true>(
    uid: string,
    params: CursorParams & WaitOptions<W> = {},
  ): Promise<Waited<ApiResponse<FollowPageData>, W>> {
    const { wait, maxWaitMs, ...query } = params;
    return this.t.getWaiting(`/v1/creators/${handle(uid)}/followers`, query, { wait, maxWaitMs });
  }

  /** Iterates over every page of {@link followers}. */
  iterFollowers(uid: string, params: CursorParams & { maxWaitMs?: number } = {}, options?: PaginateOptions) {
    return paginate((p: CursorParams & { maxWaitMs?: number }) => this.followers(uid, p), params, options);
  }

  /** `GET /v1/creators/{uid}/following` (paged, 202 aware). */
  following<W extends boolean = true>(
    uid: string,
    params: CursorParams & WaitOptions<W> = {},
  ): Promise<Waited<ApiResponse<FollowPageData>, W>> {
    const { wait, maxWaitMs, ...query } = params;
    return this.t.getWaiting(`/v1/creators/${handle(uid)}/following`, query, { wait, maxWaitMs });
  }

  /** Iterates over every page of {@link following}. */
  iterFollowing(uid: string, params: CursorParams & { maxWaitMs?: number } = {}, options?: PaginateOptions) {
    return paginate((p: CursorParams & { maxWaitMs?: number }) => this.following(uid, p), params, options);
  }

  /**
   * `GET /v1/creators/{uid}/gifters`: top gifters of the creator's rooms (`gifter:read`). Below the Pro plan only
   * the first 5 rows, with `data.teaser`.
   */
  gifters(uid: string, params: { window?: "7d" | "30d"; limit?: number } = {}): Promise<ApiResponse<GifterListData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/gifters`, { query: { ...params } });
  }

  /** `GET /v1/creators/{uid}/insights`: handle history, daily diamonds, league snapshots. */
  insights(uid: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/insights`);
  }

  /** `GET /v1/creators/{uid}/videos`: stored videos, newest first (`content:read`). */
  videos(uid: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/videos`);
  }
}

// ---------------------------------------------------------------- agencies

export interface AgencyListParams {
  q?: string;
  /** Region bucket (`VN`, `US+`, `MENA` ...). */
  region?: string;
  publicOnly?: boolean;
  sort?: "size" | "revenue" | "recent" | "name";
  limit?: number;
  offset?: number;
}

export class Agencies {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/agencies`: TikTok LIVE agencies directory. */
  list(params: AgencyListParams = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/agencies", { query: { ...params } });
  }

  /** `GET /v1/agencies/{agency_id}`. */
  get(agencyId: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/agencies/${id(agencyId)}`);
  }

  /** `GET /v1/agencies/stats`: counts over the directory (optionally one region), size and revenue bands. */
  stats(params: { region?: string } = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/agencies/stats", { query: { ...params } });
  }
}

// ---------------------------------------------------------------- insights

export class Insights {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/insights/best-time`: diamonds per weekday and UTC hour of a region. */
  bestTime(params: { region?: string } = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/insights/best-time", { query: { ...params } });
  }

  /** `GET /v1/insights/presence`: per hour, how many tracked ranked creators were live. */
  presence(params: { region?: string; hours?: number } = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/insights/presence", { query: { ...params } });
  }
}

// ---------------------------------------------------------------- videos

export interface VideoCommentsParams extends CursorParams {
  /** Return the replies of this comment. */
  parentCommentId?: string;
}

export class Videos {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/videos/{video_id}`: one stored video with its counters. */
  get(videoId: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/videos/${id(videoId)}`);
  }

  /** `GET /v1/videos/{video_id}/comments` (paged, 202 aware). */
  comments<W extends boolean = true>(
    videoId: string,
    params: VideoCommentsParams & WaitOptions<W> = {},
  ): Promise<Waited<ApiResponse<VideoCommentsData>, W>> {
    const { wait, maxWaitMs, ...query } = params;
    return this.t.getWaiting(`/v1/videos/${id(videoId)}/comments`, query, { wait, maxWaitMs });
  }

  /** Iterates over every page of {@link comments}. */
  iterComments(videoId: string, params: VideoCommentsParams & { maxWaitMs?: number } = {}, options?: PaginateOptions) {
    return paginate((p: VideoCommentsParams & { maxWaitMs?: number }) => this.comments(videoId, p), params, options);
  }
}

// ---------------------------------------------------------------- trends, gifts, gifters

export class Trends {
  constructor(private readonly t: Transport) {}

  /**
   * `GET /v1/trends`: TikTok's Discover list of a region (default `US`), by rank, with lifecycle `status`, category,
   * 24 h / 7 d changes and a 30-day sparkline; trends that left the list in the last 7 days are under `dropped`.
   */
  list(params: { region?: string; type?: "hashtag" | "sound" } = {}): Promise<ApiResponse<TrendsData>> {
    return this.t.request("GET", "/v1/trends", { query: { ...params } });
  }

  /**
   * `GET /v1/trends/{trend_type}/{trend_id}`: one trend with its 90-day history and sample videos. A hashtag's
   * leading `#` is dropped.
   */
  get(
    trendType: "hashtag" | "sound",
    trendId: string,
    params: { region?: string } = {},
  ): Promise<ApiResponse<TrendDetail>> {
    const trend = trendType === "hashtag" ? trendId.trim().replace(/^#/, "") : trendId;
    return this.t.request("GET", `/v1/trends/${id(trendType)}/${id(trend)}`, { query: { ...params } });
  }
}

export interface GiftListParams {
  q?: string;
  minCoins?: number;
  maxCoins?: number;
  region?: string;
  sort?: "coins" | "name" | "recent";
  limit?: number;
}

export class Gifts {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/gifts`: TikTok gifts seen in recorded rooms (`live:read`). */
  list(params: GiftListParams = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/gifts", { query: { ...params } });
  }
}

export interface GifterListParams {
  window?: "7d" | "30d";
  segment?: "whale" | "rising" | "regular" | "one_time" | "occasional";
  region?: string;
  limit?: number;
}

export class Gifters {
  constructor(private readonly t: Transport) {}

  /**
   * `GET /v1/gifters`: who gifts in recorded rooms (`gifter:read`). Below the Pro plan only the first 5 rows,
   * with `data.teaser`.
   */
  list(params: GifterListParams = {}): Promise<ApiResponse<GifterListData>> {
    return this.t.request("GET", "/v1/gifters", { query: { ...params } });
  }

  /**
   * `GET /v1/gifters/{gifter_user_id}`: one gifter in depth (totals against the previous window, 30 days per day,
   * top creators, and a `profile` seen through the creators the workspace follows). Id or handle (`@` dropped).
   */
  get(gifterUserId: string, params: { window?: "7d" | "30d" } = {}): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/gifters/${handle(gifterUserId)}`, { query: { ...params } });
  }
}

// ---------------------------------------------------------------- live

/** Filters shared by the LIVE history lists, `live.sessions` and `live.creators`. */
export interface LiveHistoryFilters {
  /** Only this creator (handle without `@`). */
  creatorUniqueId?: string;
  /**
   * `1h`, `today` (from midnight in the workspace time zone), `7d`, `30d`, `all` or `range` with `from` and `to`.
   * Without it: the whole history window.
   */
  scope?: LiveHistoryScope;
  /**
   * Range start: a local day `YYYY-MM-DD` of the workspace time zone (included) or an ISO 8601 instant (a `Date` is
   * sent as UTC ISO).
   */
  from?: string | Date;
  /** Range end: a local day `YYYY-MM-DD` (included) or an ISO 8601 instant (excluded). At most 400 days after `from`. */
  to?: string | Date;
  /** Part of the creator handle (with or without `@`). */
  q?: string;
  /** `live`: still running; `ended`: recorded and finished. */
  status?: LiveSessionStatus;
  /** Only sessions of at least this many seconds. */
  minDuration?: number;
  /** Only sessions with at least this many diamonds. */
  minDiamonds?: number;
  /** Sort direction (default `desc`). */
  order?: SortOrder;
}

export interface SessionsParams extends CursorParams, LiveHistoryFilters {
  /** Sort key (default `started`); `sort` and `order` hold across pages. */
  sort?: LiveSessionsSort;
}

export interface LiveCreatorsParams extends LiveHistoryFilters {
  /** Sort key (default `diamonds`; `started` is the last session). */
  sort?: LiveCreatorsSort;
}

/** Time range of a creator's LIVE page: a preset `scope`, or a custom `from` + `to` (ISO 8601 or `Date`). */
export interface LiveScopeParams {
  scope?: LiveScope;
  /** Custom range start; needs `to`. */
  from?: string | Date;
  /** Custom range end; needs `from`. */
  to?: string | Date;
}

export interface LiveBoardParams {
  /** `today` (default, from midnight in the workspace time zone), `7d` or `30d`. */
  scope?: BoardScope;
  /** Only creators with this roster status (`none`: not on the roster). */
  rosterStatus?: RosterStatus;
  /** Only creators of this roster group id (`none`: ungrouped). */
  group?: string;
}

export type GiftBreakdownParams = LiveScopeParams & CursorParams;

export class Live {
  constructor(private readonly t: Transport) {}

  /**
   * `GET /v1/live/board`: every creator on the workspace's watchlist, LIVE ones first, with diamonds per hour
   * against their typical rate (`spiking`), presence over 7 days, top gifters and fleet KPIs.
   */
  board(params: LiveBoardParams = {}): Promise<ApiResponse<LiveBoardData>> {
    return this.t.request("GET", "/v1/live/board", { query: { ...params } });
  }

  /**
   * `GET /v1/creators/{uid}/live`: a followed creator's LIVE page for a scope (default `live`): status, KPIs,
   * diamonds series, top gifters (first 5 below Pro, `giftersTeaser`) and gifts, 14-day schedule.
   */
  creator(uid: string, params: LiveScopeParams = {}): Promise<ApiResponse<CreatorLiveData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/live`, { query: { ...params } });
  }

  /** `GET /v1/creators/{uid}/battles`: PK battles overlapping the scope (default `live`), the running one and the record. */
  battles(uid: string, params: LiveScopeParams = {}): Promise<ApiResponse<BattlesData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/battles`, { query: { ...params } });
  }

  /** `GET /v1/creators/{uid}/battles/{battle_id}`: one battle with its score timeline, lead changes and donors. */
  battle(uid: string, battleId: string): Promise<ApiResponse<BattleDetail>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/battles/${id(battleId)}`);
  }

  /** `GET /v1/creators/{uid}/rivals`: PK opponents over the scope (default `30d`), most battles first. */
  rivals(uid: string, params: LiveScopeParams = {}): Promise<ApiResponse<RivalsData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/rivals`, { query: { ...params } });
  }

  /**
   * `GET /v1/creators/{uid}/gifters/{gifter_id}/gifts`: what one gifter sent to the creator over the scope (paged,
   * `gifter:read`). Below the Pro plan only the first 5 rows, with `data.teaser`.
   */
  gifterGifts(uid: string, gifterId: string, params: GiftBreakdownParams = {}): Promise<ApiResponse<GifterGiftsData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/gifters/${id(gifterId)}/gifts`, { query: { ...params } });
  }

  /** Iterates over every page of {@link gifterGifts}. */
  iterGifterGifts(uid: string, gifterId: string, params: GiftBreakdownParams = {}, options?: PaginateOptions) {
    return paginate((p: GiftBreakdownParams) => this.gifterGifts(uid, gifterId, p), params, options);
  }

  /**
   * `GET /v1/creators/{uid}/gifts/{gift_id}/senders`: who sent one gift to the creator over the scope (paged,
   * `gifter:read`). Below the Pro plan only the first 5 rows, with `data.teaser`.
   */
  giftSenders(uid: string, giftId: string, params: GiftBreakdownParams = {}): Promise<ApiResponse<GiftSendersData>> {
    return this.t.request("GET", `/v1/creators/${handle(uid)}/gifts/${id(giftId)}/senders`, { query: { ...params } });
  }

  /** Iterates over every page of {@link giftSenders}. */
  iterGiftSenders(uid: string, giftId: string, params: GiftBreakdownParams = {}, options?: PaginateOptions) {
    return paginate((p: GiftBreakdownParams) => this.giftSenders(uid, giftId, p), params, options);
  }

  /**
   * `GET /v1/live/sessions`: recorded sessions of followed creators (paged). Newest first by default, running
   * sessions first on the first page; filter by `scope` or `from` + `to`, `q`, `status`, `minDuration`,
   * `minDiamonds` and sort with `sort` + `order`. A session counts in the range it started in.
   */
  sessions(params: SessionsParams = {}): Promise<ApiResponse<LiveSessionsData>> {
    return this.t.request("GET", "/v1/live/sessions", { query: { ...params } });
  }

  /** Iterates over every page of {@link sessions}. */
  iterSessions(params: SessionsParams = {}, options?: PaginateOptions) {
    return paginate((p: SessionsParams) => this.sessions(p), params, options);
  }

  /**
   * `GET /v1/live/creators`: one row per creator on the workspace's watchlist (a manager: their assigned hosts),
   * LIVE now or not, with sessions, LIVE seconds, diamonds, gifts, peak viewers, the last session and one cell per
   * local day over the scope. Same filters as {@link sessions}; `status` keeps creators LIVE now (`live`) or not
   * (`ended`), and with `minDuration` or `minDiamonds` only the sessions that pass count. Not paged.
   */
  creators(params: LiveCreatorsParams = {}): Promise<ApiResponse<LiveCreatorsData>> {
    return this.t.request("GET", "/v1/live/creators", { query: { ...params } });
  }

  /**
   * `GET /v1/live/sessions/{session_id}`: one session with gift and gifter rollups. A session older than the
   * plan's history window throws a `TokTokDataError` with `isPlanLimit` (`history_window_exceeded`).
   */
  session(sessionId: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/live/sessions/${id(sessionId)}`);
  }

  /** `GET /v1/live/sessions/{session_id}/timeline`: the session minute by minute. */
  timeline(sessionId: string): Promise<ApiResponse> {
    return this.t.request("GET", `/v1/live/sessions/${id(sessionId)}/timeline`);
  }

  /** `GET /v1/live/sessions/compare`: 2 to 4 sessions side by side. */
  compare(ids: readonly string[]): Promise<ApiResponse> {
    if (ids.length < 2 || ids.length > 4) {
      return Promise.reject(new RangeError(`compare() takes 2 to 4 session ids, got ${ids.length}.`));
    }
    return this.t.request("GET", "/v1/live/sessions/compare", { query: { ids } });
  }

  /** `GET /v1/live/creators/{uid}/performance`: one row per recorded session (paged). */
  performance(uid: string, params: CursorParams = {}): Promise<ApiResponse<LivePerformanceData>> {
    return this.t.request("GET", `/v1/live/creators/${handle(uid)}/performance`, { query: { ...params } });
  }

  /** Iterates over every page of {@link performance}. */
  iterPerformance(uid: string, params: CursorParams = {}, options?: PaginateOptions) {
    return paginate((p: CursorParams) => this.performance(uid, p), params, options);
  }

  /**
   * `POST /v1/live/creators/{uid}/refresh`: queue a refresh request (202 `{queued, jobId}`). Free (no credits),
   * limited to 10 requests a minute per user (429 with `Retry-After` beyond that). The job fetches nothing from
   * TikTok yet, so it changes no data.
   */
  refresh(uid: string): Promise<{ queued: boolean; jobId?: string; [key: string]: unknown }> {
    return this.t.request("POST", `/v1/live/creators/${handle(uid)}/refresh`);
  }

  /**
   * `GET /v1/live/creators/{uid}/playback`: signed, expiring HLS/FLV URL of the current room, played straight from
   * TikTok's CDN (`live:stream`, 202 aware). A lookup that makes TikTok resolve the room costs `live-playback`
   * (1,250 credits), whatever it finds; an answer from a recent lookup of the same room (`cached: true`, the poll
   * after a 202) is a cached read. A workspace starts at most 2 / 5 / 10 / 20 new lookups a minute (Free / Starter /
   * Pro / Agency), then 429 `live_playback_limit_exceeded` with `Retry-After`. Check `live.creator(uid)` first to
   * know whether the creator is live.
   */
  playback<W extends boolean = true>(uid: string, options: WaitOptions<W> = {}): Promise<Waited<ApiResponse, W>> {
    return this.t.getWaiting(`/v1/live/creators/${handle(uid)}/playback`, undefined, options);
  }

  /** `GET /v1/live/creators/{uid}/comments`: latest LIVE chat; pass the previous `cursor` as `after`. Free. */
  comments(uid: string, params: { after?: string | null } = {}): Promise<LiveComments> {
    return this.t.request("GET", `/v1/live/creators/${handle(uid)}/comments`, { query: { ...params } });
  }
}

// ---------------------------------------------------------------- alerts

export class Alerts {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/alerts/rules`. Scope `webhook:manage`. */
  listRules(): Promise<{ rules?: AlertRule[]; [key: string]: unknown }> {
    return this.t.request("GET", "/v1/alerts/rules");
  }

  /** `POST /v1/alerts/rules`. A webhook channel's signing secret comes back once, in `webhookSecrets`. */
  createRule(body: AlertRuleCreateInput): Promise<{ rule: AlertRule; webhookSecrets: JsonObject[]; [key: string]: unknown }> {
    return this.t.request("POST", "/v1/alerts/rules", { body });
  }

  /** `PATCH /v1/alerts/rules/{rule_id}`: send only the fields to change; `channels` replaces the list. */
  updateRule(ruleId: string, body: AlertRuleInput): Promise<{ rule: AlertRule; [key: string]: unknown }> {
    return this.t.request("PATCH", `/v1/alerts/rules/${id(ruleId)}`, { body });
  }

  /** `DELETE /v1/alerts/rules/{rule_id}`. */
  async deleteRule(ruleId: string): Promise<void> {
    await this.t.request("DELETE", `/v1/alerts/rules/${id(ruleId)}`);
  }

  /** `POST /v1/alerts/rules/{rule_id}/test`: deliver a synthetic event to every enabled channel now. */
  testRule(ruleId: string): Promise<JsonObject> {
    return this.t.request("POST", `/v1/alerts/rules/${id(ruleId)}/test`);
  }

  /** `GET /v1/alerts/fires`: every time a rule matched, newest first. */
  fires(params: { ruleId?: string; since?: string; limit?: number } = {}): Promise<JsonObject> {
    return this.t.request("GET", "/v1/alerts/fires", { query: { ...params } });
  }

  /** `GET /v1/alerts/deliveries`: one row per rule, channel and event. */
  deliveries(
    params: { ruleId?: string; status?: "delivered" | "failed" | "capped"; since?: string; limit?: number } = {},
  ): Promise<JsonObject> {
    return this.t.request("GET", "/v1/alerts/deliveries", { query: { ...params } });
  }

  /** `GET /v1/alerts/stats`: activity over the last 24 hours. */
  stats(): Promise<JsonObject> {
    return this.t.request("GET", "/v1/alerts/stats");
  }
}

// ---------------------------------------------------------------- exports

/**
 * Body of `POST /v1/exports`. Besides `export`, the key needs the scope that reads the same data: `live_sessions`
 * `live:read`, `rankings` `rank:read` (and `shop:read` for a shopping board), `gifters` `gifter:read` (Pro plan),
 * `trends` `trend:read`. Without it: 403 `insufficient_scope` with `requiredScope`. `watchlist` and
 * `recruit_pipeline` export from signed-in sessions only.
 */
export interface ExportCreateInput {
  dataset: ExportDataset;
  format: "csv" | "xlsx";
  board?: BoardKey;
  /** Region for `rankings` (default `VN`), the creators for `gifters`, the Discover list for `trends` (default `US`). */
  region?: string;
  leagueTier?: string;
  /** 1–366 (default 30). */
  rangeDays?: number;
}

export class Exports {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/exports`: exports of the workspace, newest first. Free. */
  list(): Promise<JsonObject> {
    return this.t.request("GET", "/v1/exports");
  }

  /**
   * `POST /v1/exports`: `status: ready` (201) up to 1,000 rows, else `pending` (202): see {@link waitUntilReady}.
   * Needs `export` and the dataset's read scope (see {@link ExportCreateInput}).
   */
  create(body: ExportCreateInput): Promise<ExportJob> {
    return this.t.request("POST", "/v1/exports", { body });
  }

  /** `GET /v1/exports/{job_id}`. */
  get(jobId: string): Promise<ExportJob> {
    return this.t.request("GET", `/v1/exports/${id(jobId)}`);
  }

  /** `GET /v1/exports/{job_id}/download`: the file, as text (default, CSV) or bytes (`as: "bytes"`, Excel). */
  download(jobId: string, options?: { as?: "text" }): Promise<string>;
  download(jobId: string, options: { as: "bytes" }): Promise<Uint8Array>;
  download(jobId: string, options: { as?: "text" | "bytes" } = {}): Promise<string | Uint8Array> {
    return this.t.download(`/v1/exports/${id(jobId)}/download`, options.as ?? "text");
  }

  /**
   * Polls {@link get} every `intervalMs` (default 2 s, or the `Retry-After` hint) until `status` is
   * `ready` or `failed`. Throws {@link PendingTimeoutError} after `timeoutMs` (default 300 s).
   */
  async waitUntilReady(jobId: string, options: { timeoutMs?: number; intervalMs?: number } = {}): Promise<ExportJob> {
    const timeoutMs = options.timeoutMs ?? 300_000;
    const intervalMs = options.intervalMs ?? 2_000;
    const started = Date.now();
    const path = `/v1/exports/${id(jobId)}`;
    for (;;) {
      const result = await this.t.send("GET", path);
      const job = result.body as ExportJob;
      if (job?.status === "ready" || job?.status === "failed") return job;
      const hinted = parseRetryAfter(result.headers.get("retry-after"));
      const delay = hinted !== undefined ? Math.max(1, Math.min(hinted, 60)) * 1000 : intervalMs;
      const waited = Date.now() - started;
      if (waited + delay > timeoutMs) {
        throw new PendingTimeoutError({ path, body: job, retryAfterSeconds: Math.ceil(delay / 1000), waitedMs: waited });
      }
      await sleep(delay);
    }
  }
}

// ---------------------------------------------------------------- account

export class Account {
  constructor(private readonly t: Transport) {}

  /** `GET /v1/entitlements`: plan, modules, rate limits and credit wallet. Free, scope `keys:manage`. */
  entitlements(params: { period?: string } = {}): Promise<ApiResponse> {
    return this.t.request("GET", "/v1/entitlements", { query: { ...params } });
  }

  /** `GET /v1/usage`: credits spent per operation in a billing period. Free, scope `keys:manage`. */
  usage(params: { period?: string; limit?: number } = {}): Promise<Usage> {
    return this.t.request("GET", "/v1/usage", { query: { ...params } });
  }
}
