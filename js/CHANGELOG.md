# Changelog

All notable changes to `@toktokdata.live/sdk`. The project follows
[semantic versioning](https://semver.org/); the API path `/v1` only grows compatibly.

## 0.3.0

### Added

- `live.sessions` filters and sort: `scope` (`1h`, `today`, `7d`, `30d`, `all`, `range`), `from` /
  `to` (local days `YYYY-MM-DD` or instants), `q`, `status`, `minDuration`, `minDiamonds`, `sort`
  and `order` (also on `live.iterSessions`, kept across pages).
- `live.creators(params)`: LIVE history by creator (`GET /v1/live/creators`, `live:read`), with the
  same filters; typed as `LiveCreatorsData`.
- `exports.create` accepts the `trends` dataset (`trend:read`); `ExportDataset` type.
- `TokTokDataError.requiredScope` (and `ErrorEnvelope.requiredScope`): the scope an
  `insufficient_scope` answer says the key needs.
- Types `LiveHistoryScope`, `LiveSessionStatus`, `LiveSessionsSort`, `LiveCreatorsSort`, `SortOrder`,
  `LiveCreatorSummary`, and `historyWindowDays` / `historyTruncated` / `timeZone` on
  `LiveSessionsData`.
- `lastRateLimit.interval`: the plan's gap between two requests (`X-RateLimit-Interval`).

### Changed

- Docs: the plan limits of D78 (one request every 30 / 15 / 7 s on Free / Starter / Pro, answered
  `429 request_interval_exceeded`; key caps and lifetimes); Enterprise is retired, Agency has
  unlimited history.
- `openapi/openapi.json` synced with the API: LIVE history filters and `GET /v1/live/creators`,
  the `trends` export dataset, `requiredScope` on the error envelope, the plan gap's `429`, the
  Agency figures of `GET /v1/entitlements`.
- Docs: `live:stream` playback is enabled: a new lookup costs `live-playback` (1,250 credits), an
  answer from a recent lookup of the same room is a cached read, and a workspace starts at most
  2 / 5 / 10 / 20 lookups a minute (Free / Starter / Pro / Agency), then
  `429 live_playback_limit_exceeded` with `Retry-After`.
- Docs: `POST /v1/live/creators/{uid}/refresh` is free (no credits), limited to 10 requests a minute
  per user.
- Docs: creating an export needs `export` and the dataset's read scope (`live:read`, `rank:read`
  (+ `shop:read` for a shopping board), `gifter:read`, `trend:read`); the examples say so.

## 0.2.0

### Added

- `agencies.stats({ region })`: counts and size/revenue bands over the agency directory
  (`GET /v1/agencies/stats`).
- `trends.get(trendType, trendId, { region })`: one trend with its 90-day history and sample
  videos (`GET /v1/trends/{trend_type}/{trend_id}`; a leading `#` on a hashtag is dropped).
- `gifters.get(gifterUserId, { window })`: one gifter in depth (`GET /v1/gifters/{gifter_user_id}`;
  id or handle, a leading `@` is dropped).
- `live.board({ scope, rosterStatus, group })`: the watchlist's live board (`GET /v1/live/board`).
- A followed creator's LIVE page and PK battles, each taking `scope` or a custom `from` + `to`:
  `live.creator(uid)` (`GET /v1/creators/{uid}/live`), `live.battles(uid)`,
  `live.battle(uid, battleId)` and `live.rivals(uid)`.
- Paged gift breakdowns with async iterators: `live.gifterGifts(uid, gifterId)` /
  `live.iterGifterGifts(...)` (`GET /v1/creators/{uid}/gifters/{gifter_id}/gifts`) and
  `live.giftSenders(uid, giftId)` / `live.iterGiftSenders(...)`
  (`GET /v1/creators/{uid}/gifts/{gift_id}/senders`).
- `TokTokDataError.isPlanLimit`: `403` with code `module_not_entitled` or
  `history_window_exceeded`; the latter's `details` carry `historyWindowDays` and `requiredTier`
  (typed on `ErrorEnvelope`).
- Alert event types `diamond_spike` and `trend_new` in `AlertEventType`.
- Light response types: `Teaser` (the `teaser` block `{ rows, total, requiredTier }` of tables
  reserved for a higher plan), `Trend` / `TrendDetail` / `TrendsData` with the lifecycle fields
  (`status`, `category`, 24 h / 7 d changes, `sparkline`, `dropped`), `Battle`, `BattleTeam`,
  `BattleHost`, `BattleDetail`, `BattlesData`, `RivalsData`, `LiveBoardData`, `CreatorLiveData`,
  `GifterGiftsData`, `GiftSendersData`, `GifterListData`, and the literal types `LiveScope`,
  `BoardScope`, `RosterStatus` and `GifterAccess`. Param types `LiveScopeParams`,
  `LiveBoardParams` and `GiftBreakdownParams`.
- Query values may be `Date`s: they are sent as ISO 8601 (UTC).

### Changed

- `trends.list`, `gifters.list` and `creators.gifters` return typed `data` (`TrendsData`,
  `GifterListData`); the runtime body is unchanged.

### Notes

- A `401` for a suspended or deleted account carries code `account_suspended` or
  `account_deleted`; `isUnauthorized` covers both.
- Plan limits in successful answers are data, not errors: lists stop at the plan's history window
  and tables for a higher tier come back with a `teaser` block.

## 0.1.0

First release: a zero-dependency `fetch` client (ESM and CommonJS, TypeScript types) for every
public route of the toktokdata.live API (rankings, creators, agencies, insights, videos, trends,
gifts, gifters, LIVE sessions, alerts, exports, account) with API-key auth, retries that honour
`Retry-After`, waiting on `202` reads, cursor pagination iterators, `TokTokDataError` with helper
getters, `PendingTimeoutError`, `X-RateLimit-*` info (`lastRateLimit`) and webhook signature
verification (`@toktokdata.live/sdk/webhooks`).
