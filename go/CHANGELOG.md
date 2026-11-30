# Changelog

All notable changes to the Go module `github.com/MKK-Platform/toktokdata-sdks/go`. The project
follows [semantic versioning](https://semver.org/); the API path `/v1` only grows compatibly.
Releases are tagged `go/vX.Y.Z`.

## 0.3.0

### Added

- `LiveSessionsParams` filters and sort: `Scope` (`1h`, `today`, `7d`, `30d`, `all`, `range`),
  `From` / `To` (local days `YYYY-MM-DD` or instants), `Q`, `Status`, `MinDuration`, `MinDiamonds`,
  `Sort` and `Order` (also on `Live.SessionsIter`, kept across pages).
- `Live.Creators(ctx, *LiveCreatorsParams)`: LIVE history by creator (`GET /v1/live/creators`,
  `live:read`), with the same filters.
- `ExportCreateParams.Dataset` documents `trends` (`trend:read`).
- `APIError.RequiredScope`: the scope an `insufficient_scope` answer says the key needs.
- Constants `CodeRequestIntervalExceeded` and `CodePlaybackLimitExceeded`.
- `RateLimit.Interval`: the plan's gap between two requests (`X-RateLimit-Interval`, -1 when absent).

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

- `Agencies.Stats(ctx, *AgenciesStatsParams)`: counts and size/revenue bands over the agency
  directory (`GET /v1/agencies/stats`).
- `Trends.Get(ctx, trendType, trendID, *TrendGetParams)`: one trend with its 90-day history and
  sample videos (`GET /v1/trends/{trend_type}/{trend_id}`; a leading `#` on a hashtag is dropped).
- `Gifters.Get(ctx, gifterUserID, *GifterGetParams)`: one gifter in depth
  (`GET /v1/gifters/{gifter_user_id}`; a leading `@` is dropped).
- `Live.Board(ctx, *LiveBoardParams)`: the watchlist's live board (`GET /v1/live/board`).
- A followed creator's LIVE page and PK battles, each taking `Scope` or `From` + `To`:
  `Live.Creator` (`GET /v1/creators/{uid}/live`), `Live.Battles`, `Live.Battle(ctx, uid,
  battleID)` and `Live.Rivals`.
- Paged gift breakdowns with iterators: `Live.GifterGifts` / `Live.GifterGiftsIter`
  (`GET /v1/creators/{uid}/gifters/{gifter_id}/gifts`) and `Live.GiftSenders` /
  `Live.GiftSendersIter` (`GET /v1/creators/{uid}/gifts/{gift_id}/senders`).
- `IsPlanLimit(err)`: `403` with code `module_not_entitled` or `history_window_exceeded` (the
  latter's `Details` carry `historyWindowDays` and `requiredTier`).
- Error code constants (`CodeModuleNotEntitled`, `CodeHistoryWindowExceeded`,
  `CodeAccountSuspended`, `CodeAccountDeleted`, ...) for switching on `APIError.Code`.
- Alert event type constants `AlertEventGift` ... `AlertEventAll`, including the new
  `AlertEventDiamondSpike` (`diamond_spike`) and `AlertEventTrendNew` (`trend_new`).
- `Teaser`, the `teaser` block `{rows, total, requiredTier}` of tables reserved for a higher
  plan, for decoding into your own types.

### Notes

- A `401` for a suspended or deleted account carries code `account_suspended` or
  `account_deleted`; `IsUnauthorized` covers both.
- `IsForbidden` stays true for every `403`, plan limits included.

## 0.1.0

First release: a standard-library-only client for every public route of the toktokdata.live API
(rankings, creators, agencies, insights, videos, trends, gifts, gifters, LIVE sessions, alerts,
exports, account) with API-key auth, retries that honour `Retry-After`, waiting on `202` reads,
cursor pagination iterators (`PageIterator`), `*APIError` with helpers, `PendingTimeoutError`,
`X-RateLimit-*` info (`LastRateLimit`) and webhook signature verification (`VerifyWebhook`).
