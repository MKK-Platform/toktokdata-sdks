/**
 * Light response types. The API only grows compatibly, so every object keeps an index signature:
 * fields not listed here are still there at runtime, typed as `unknown`.
 */

export type JsonObject = Record<string, unknown>;

/** How fresh and complete the data is, and where it comes from. */
export interface Provenance {
  /** When the data was observed (never when it was served); `null` when nothing was observed yet. */
  observedAt: string | null;
  freshness: "near_realtime" | "historical" | "stale" | (string & {});
  source: string;
  /** `official`: TikTok's own number. `derived`: observed, counted or computed by toktokdata.live. */
  sourceKind: "official" | "derived" | (string & {});
  /** `observed`, `complete`, `partial`, `stale` or `not-covered`. */
  coverageStatus: string;
  methodologyVersion: string;
  window: { from?: string | null; to?: string | null; label?: string; [key: string]: unknown } | null;
  [key: string]: unknown;
}

/** The standard read envelope: `{ data, provenance }`. */
export interface ApiResponse<T = JsonObject> {
  data: T;
  provenance: Provenance;
  [key: string]: unknown;
}

/** Body of a `202` "not ready yet" answer. */
export interface PendingResponse {
  status: "resolving" | "saturated" | (string & {});
  jobId?: string;
  retryAfterSeconds?: number;
  [key: string]: unknown;
}

/** A page of a cursor list: `data.nextCursor` is `null` on the last page. */
export interface CursorPageData {
  nextCursor: string | null;
  hasMore?: boolean;
  [key: string]: unknown;
}

export type CursorPage<T extends CursorPageData = CursorPageData> = ApiResponse<T>;

export type OfficialBoardKey =
  | "daily"
  | "hourly"
  | "popular_live"
  | "gaming_daily"
  | "gaming_weekly"
  | "shopping_daily"
  | "shopping_weekly"
  | `league_${"a" | "b" | "c" | "d"}${1 | 2 | 3 | 4 | 5}`;

/** A board key; known keys autocomplete, any string is accepted. */
export type BoardKey = OfficialBoardKey | (string & {});

export interface BoardEntry {
  rank: number;
  score: number | null;
  creatorUid: string | null;
  uniqueId: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  isLive: boolean | null;
  roomId: string | null;
  movement: string | null;
  previousRank: number | null;
  /** True when the plan does not unmask this row: no identity, see `unmaskTier` and `maskedRef`. */
  masked: boolean;
  unmaskTier: string | null;
  maskedRef?: string | null;
  sparkline?: Array<number | null> | null;
  [key: string]: unknown;
}

export interface BoardCoverage {
  completeBoards: number;
  expectedBoards: number;
  ratio: number;
  threshold: number;
  [key: string]: unknown;
}

export interface OfficialBoardData {
  board: {
    kind: string;
    board: string;
    region: string;
    periodKey: string | null;
    resetAt: string | null;
    /** Read `publishable` and `coverage` before showing entries. */
    publishable: boolean;
    coverage: BoardCoverage | null;
    entries: BoardEntry[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface RankingHistoryData extends CursorPageData {
  board: string;
  region: string;
  periods: Array<{
    periodKey: string;
    observedAt: string | null;
    coverageStatus: string;
    publishable: boolean;
    entries: BoardEntry[];
    [key: string]: unknown;
  }>;
}

export interface Creator {
  tiktokUserId: string | null;
  uniqueId: string;
  displayName: string | null;
  region: string | null;
  signature: string | null;
  avatarUrl: string | null;
  followerCount: number | null;
  followingCount: number | null;
  verified: boolean | null;
  [key: string]: unknown;
}

export interface CreatorData {
  creator: Creator;
  [key: string]: unknown;
}

export interface FollowPageData extends CursorPageData {
  tiktokUserId: string | null;
  uniqueId: string;
  direction: "followers" | "following" | (string & {});
  entries: JsonObject[];
  isPrivate: boolean;
}

export interface LiveSessionSummary {
  id: string;
  roomKey: string;
  roomId: string | null;
  creatorUniqueId: string | null;
  startedAt: string;
  /** `null` while the session is still running. */
  endedAt: string | null;
  peakViewerCount: number | null;
  giftCount: number | null;
  totalGiftDiamonds: number | null;
  durationSeconds: number | null;
  [key: string]: unknown;
}

export interface LiveSessionsData extends CursorPageData {
  items: LiveSessionSummary[];
  /** The plan's history window in days (`null`: unlimited). */
  historyWindowDays?: number | null;
  /** True when the plan's history window cut the range short. */
  historyTruncated?: boolean;
  /** The workspace time zone that local days (`today`, `YYYY-MM-DD` bounds) are read in. */
  timeZone?: string;
}

/** One local day of a creator's LIVE history (workspace time zone). */
export interface LiveCreatorDay {
  day: string;
  sessions: number;
  seconds: number;
  diamonds: number;
  [key: string]: unknown;
}

/** One creator of `GET /v1/live/creators`: LIVE now or not, and their LIVE history over the scope. */
export interface LiveCreatorSummary {
  handle: string | null;
  uid: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  isLive: boolean;
  liveSource: string | null;
  liveSessionId: string | null;
  liveSince: string | null;
  sessions: number;
  liveSeconds: number;
  diamonds: number;
  gifts: number;
  peakViewers: number | null;
  lastSession: {
    id: string;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number | null;
    totalGiftDiamonds: number | null;
    [key: string]: unknown;
  } | null;
  /** One cell per local day of the range; `null` when the day was not observed. */
  days: Array<LiveCreatorDay | null>;
  [key: string]: unknown;
}

export interface LiveCreatorsData {
  items: LiveCreatorSummary[];
  from: string | null;
  to: string | null;
  timeZone: string;
  historyWindowDays: number | null;
  historyTruncated: boolean;
  [key: string]: unknown;
}

export interface LivePerformanceData extends CursorPageData {
  items: JsonObject[];
  followed: boolean;
}

export interface VideoCommentsData extends CursorPageData {
  videoId: string;
  parentCommentId: string | null;
  comments: Array<{
    commentId: string;
    text: string;
    diggCount: number | null;
    replyCount: number | null;
    createTime: string | null;
    authorUniqueId: string | null;
    [key: string]: unknown;
  }>;
}

/** `GET /v1/live/creators/{uid}/comments` is flat (no `data` wrapper). */
export interface LiveComments {
  status: "tracked" | "not_tracked" | (string & {});
  followed: boolean;
  roomId?: string | null;
  items: Array<{
    id: string;
    createdAt: string;
    comment: string;
    user: { uniqueId: string | null; nickname: string | null; avatarUrl: string | null; [key: string]: unknown };
    [key: string]: unknown;
  }>;
  /** Pass as `after` on the next poll. */
  cursor?: string | null;
  provenance?: Provenance;
  [key: string]: unknown;
}

/** `GET /v1/usage` is flat (no `data` wrapper). */
export interface Usage {
  period: string;
  balance: { remaining: number; spent: number; [key: string]: unknown };
  items: JsonObject[];
  provenance?: Provenance;
  [key: string]: unknown;
}

export interface ExportJob {
  id: string;
  dataset: string;
  format: "csv" | "xlsx" | (string & {});
  status: "pending" | "ready" | "failed" | (string & {});
  rowCount: number | null;
  filename: string | null;
  downloadUrl: string | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
  [key: string]: unknown;
}

export interface AlertChannelInput {
  channelType: "webhook" | "email" | "in_app" | "telegram" | "discord" | "zalo";
  target?: string;
  enabled?: boolean;
}

export type AlertEventType =
  | "gift"
  | "envelope"
  | "goodyBag"
  | "live_start"
  | "live_end"
  | "host_quiet"
  | "league_change"
  | "diamond_target"
  | "follower_milestone"
  /** Checked every 5 min while LIVE: the last hour reached 3x the creator's typical diamonds per hour. */
  | "diamond_spike"
  /** A hashtag or sound entered TikTok's Discover list of the rule's `region` (use scope `any`; not in `*`). */
  | "trend_new"
  | "*";

export interface AlertRuleInput {
  name?: string;
  creatorUniqueId?: string | null;
  scope?: "creator" | "any" | "watchlist" | "gifter_watchlist";
  region?: string | null;
  eventTypes?: AlertEventType[];
  minDiamondCount?: number | null;
  minFollowerMilestone?: number | null;
  enabled?: boolean;
  /** Replaces the whole channel list on update. */
  channels?: AlertChannelInput[];
  [key: string]: unknown;
}

export interface AlertRuleCreateInput extends AlertRuleInput {
  name: string;
}

export interface AlertRule {
  id: string;
  name: string;
  creatorUniqueId: string | null;
  scope: string;
  region: string | null;
  eventTypes: string[];
  enabled: boolean;
  channels: Array<{
    id: string;
    channelType: string;
    target: string | null;
    enabled: boolean;
    hasSigningSecret: boolean;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

// ---------------------------------------------------------------- plan limits

/**
 * A table reserved for a higher tier comes back with its first rows and this block
 * (`null` when the plan sees every row). Nothing to retry: upgrade to `requiredTier` for the rest.
 */
export interface Teaser {
  /** Rows returned. */
  rows: number;
  /** Rows the full table has. */
  total: number | null;
  /** The lowest plan tier that sees every row (`pro`, ...). */
  requiredTier: string;
  [key: string]: unknown;
}

/** Time range of a creator's LIVE page and its sub-resources. */
export type LiveScope = "live" | "1h" | "today" | "7d" | "30d" | "all";

/**
 * Time range of the LIVE history lists (`live.sessions`, `live.creators`): `today` starts at midnight in the
 * workspace time zone; `range` takes `from` and `to`. Without a scope: the whole history window.
 */
export type LiveHistoryScope = "1h" | "today" | "7d" | "30d" | "all" | "range";

/** Session state filter of the LIVE history lists. */
export type LiveSessionStatus = "live" | "ended";

/** Sort key of `live.sessions` (default `started`). */
export type LiveSessionsSort = "started" | "duration" | "diamonds" | "peak" | "gifts";

/** Sort key of `live.creators` (default `diamonds`; `started` is the last session). */
export type LiveCreatorsSort = "diamonds" | "duration" | "sessions" | "peak" | "gifts" | "started";

/** Sort direction (default `desc`). */
export type SortOrder = "desc" | "asc";

/** Dataset of `POST /v1/exports`; each needs `export` plus the scope that reads the same data. */
export type ExportDataset = "live_sessions" | "rankings" | "gifters" | "trends" | "watchlist" | "recruit_pipeline";

/** Time range of the watchlist live board. */
export type BoardScope = "today" | "7d" | "30d";

/** Roster status filter of the live board (`none`: not on the roster). */
export type RosterStatus = "active" | "paused" | "left" | "none";

/** `full` on Pro and above, `teaser` (first rows only) or `locked` below. */
export type GifterAccess = "full" | "teaser" | "locked" | (string & {});

// ---------------------------------------------------------------- trends

/** Lifecycle of a trend on TikTok's Discover list (`dropped` once it left the list). */
export type TrendStatus = "new" | "rising" | "steady" | "falling" | "cooling" | "dropped" | (string & {});

export interface Trend {
  trendType: "hashtag" | "sound" | (string & {});
  /** Hashtag name without `#`, or the sound id. */
  trendId: string;
  region: string;
  title: string | null;
  rank: number | null;
  videoCount: number | null;
  viewCount: number | null;
  firstSeenAt: string | null;
  lastRefreshedAt?: string | null;
  /** Rule-based: `campaign`, `shopping`, `music`, `sports`, ... `other`. */
  category: string | null;
  status: TrendStatus;
  rankChange24h?: number | null;
  rankChange7d?: number | null;
  videoChange24h?: number | null;
  videoChange7d?: number | null;
  videoChangePct7d?: number | null;
  viewChange7d?: number | null;
  daysOnList?: number | null;
  /** Post time of the newest sample video TikTok shows under the trend. */
  newestSampleAt?: string | null;
  description?: string | null;
  /** 30-day daily video count. */
  sparkline?: Array<number | null>;
  [key: string]: unknown;
}

/** A trend that left the list in the last 7 days. */
export interface DroppedTrend {
  trendType: string;
  trendId: string;
  region: string;
  title: string | null;
  lastRank: number | null;
  droppedAt: string | null;
  daysOnList?: number | null;
  category?: string | null;
  [key: string]: unknown;
}

export interface TrendsData {
  region: string;
  trends: Trend[];
  dropped?: DroppedTrend[];
  /** Regions with a collected list. */
  regions?: string[];
  summary?: { total: number; statuses: Record<string, number>; categories: Record<string, number>; [key: string]: unknown };
  [key: string]: unknown;
}

export interface TrendDetail extends Trend {
  /** False once the trend left the list (`status` is then `dropped`). */
  onList: boolean;
  samples: Array<{ videoId: string; createdAt: string | null; caption: string | null; [key: string]: unknown }>;
  /** Daily history over 90 days, oldest first. */
  history: Array<{ date: string; rank: number | null; videoCount: number | null; viewCount: number | null; [key: string]: unknown }>;
}

// ---------------------------------------------------------------- gifters

export interface GifterListData {
  gifters: JsonObject[];
  /** First rows only below the Pro plan; `null` on Pro and above. */
  teaser?: Teaser | null;
  [key: string]: unknown;
}

// ---------------------------------------------------------------- live pages

export interface LiveBoardData {
  scope: BoardScope | (string & {});
  from: string | null;
  timeZone: string;
  gifterAccess: GifterAccess;
  kpis: JsonObject;
  creators: JsonObject[];
  [key: string]: unknown;
}

export interface CreatorLiveData {
  scope: LiveScope | (string & {});
  from: string | null;
  to: string | null;
  timeZone: string;
  gifterAccess: GifterAccess;
  /** First 5 gifters only below the Pro plan; `null` on Pro and above. */
  giftersTeaser: Teaser | null;
  creator: JsonObject;
  kpis: JsonObject;
  series: unknown;
  gifters: JsonObject[];
  topGifts: JsonObject[];
  schedule: unknown;
  [key: string]: unknown;
}

export interface BattleHost {
  uid: string | null;
  handle: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  followed: boolean;
  /** `null` when never observed. */
  score: number | null;
  recorded: boolean;
  isCreator: boolean;
  [key: string]: unknown;
}

export interface BattleTeam {
  /** Text; a host's user id in a free-for-all. */
  teamId: string;
  isCreatorTeam: boolean;
  score: number | null;
  rank: number | null;
  result: "win" | "lose" | "draw" | (string & {}) | null;
  hosts: BattleHost[];
  [key: string]: unknown;
}

/** One PK battle. Scores come from TikTok's battle messages; a score never observed is `null`. */
export interface Battle {
  battleId: string;
  state: "running" | "finished" | (string & {});
  isLive: boolean;
  /** `1v1`, `2v2`, `1v3`, `1v1v1v1` (free-for-all). */
  mode: string;
  freeForAll: boolean;
  rank: number | null;
  startedAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  timeLeftSeconds: number | null;
  observedFromStart: boolean;
  result: "win" | "lose" | "draw" | (string & {}) | null;
  /** The creator's team first, then by rank. */
  teams: BattleTeam[];
  [key: string]: unknown;
}

export interface BattleRecord {
  won: number;
  lost: number;
  drawn: number;
  noResult: number;
  [key: string]: unknown;
}

export interface BattlesData {
  scope: string;
  from: string | null;
  to: string | null;
  /** The battle running now, or `null`. */
  current: Battle | null;
  battles: Battle[];
  record: BattleRecord;
  [key: string]: unknown;
}

export interface BattleDetail extends Battle {
  gifterAccess: GifterAccess;
  /** Team scores over time, keyed by `teamId`. */
  timeline: Array<{ t: string; offsetSeconds: number; scores: Record<string, number | null>; [key: string]: unknown }>;
  leadChanges: Array<{ t: string; offsetSeconds: number; teamId: string; [key: string]: unknown }>;
  /** TikTok's top contributors per `teamId` (Pro and above). */
  donors: Record<string, JsonObject[]> | null;
}

export interface RivalsData {
  scope: string;
  from: string | null;
  to: string | null;
  battles: number;
  items: Array<BattleRecord & {
    opponent: { uid: string | null; handle: string | null; nickname: string | null; avatarUrl: string | null; followed: boolean; [key: string]: unknown };
    battles: number;
    lastBattleAt: string | null;
    pointsFor: number | null;
    pointsAgainst: number | null;
  }>;
  [key: string]: unknown;
}

/** A page of a per-gift breakdown (a gifter's gifts, a gift's senders). */
export interface GiftBreakdownData<T> extends CursorPageData {
  items: T[];
  total: number | null;
  scope: string;
  /** How much of the scope has a per-gift breakdown. */
  sessions: { inScope: number; withBreakdown: number; [key: string]: unknown };
  /** First 5 rows only below the Pro plan; `null` on Pro and above. */
  teaser?: Teaser | null;
}

export type GifterGiftsData = GiftBreakdownData<{
  giftId: string;
  name: string | null;
  imageUrl: string | null;
  count: number;
  diamonds: number;
  [key: string]: unknown;
}>;

export type GiftSendersData = GiftBreakdownData<{
  gifterId: string;
  displayName: string | null;
  level: number | null;
  count: number;
  diamonds: number;
  [key: string]: unknown;
}>;

/** Rate-limit headers of the last response; a field is `undefined` when its header was absent. */
export interface RateLimitInfo {
  /** Requests per second allowed (`X-RateLimit-Limit`). */
  limit?: number;
  remaining?: number;
  minuteLimit?: number;
  minuteRemaining?: number;
  dailyLimit?: number;
  dailyRemaining?: number;
  /**
   * The plan's shortest gap between two requests of the workspace, in seconds
   * (`X-RateLimit-Interval`: Free 30, Starter 15, Pro 7; absent on Agency). A request sooner answers
   * 429 `request_interval_exceeded` with `Retry-After`.
   */
  interval?: number;
}
