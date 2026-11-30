# Changelog

All notable changes to the `toktokdata` Python package. The project follows
[semantic versioning](https://semver.org/); the API path `/v1` only grows compatibly.

## 0.3.0

### Added

- `live.sessions` / `live.iter_sessions` filters and sort: `scope` (`1h`, `today`, `7d`, `30d`,
  `all`, `range`), `from_` / `to` (local days as `str` or `date`, or instants as `str` or
  `datetime`), `q`, `status`, `min_duration`, `min_diamonds`, `sort` and `order`.
- `live.creators(...)`: LIVE history by creator (`GET /v1/live/creators`, `live:read`), with the same
  filters.
- `exports.create(dataset="trends", ...)` (`trend:read`).
- `TokTokDataError.required_scope`: the scope an `insufficient_scope` answer says the key needs.
- Literal types `LiveHistoryScope`, `LiveSessionStatus`, `LiveSessionsSort`, `LiveCreatorsSort`,
  `SortOrder`; `ExportDataset` includes `trends`.
- `last_rate_limit.interval`: the plan's gap between two requests (`X-RateLimit-Interval`).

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

- `agencies.stats(region=...)`: counts and size/revenue bands over the agency directory
  (`GET /v1/agencies/stats`).
- `trends.get(trend_type, trend_id, region=...)`: one trend with its 90-day history and sample
  videos (`GET /v1/trends/{trend_type}/{trend_id}`; a leading `#` on a hashtag is stripped).
- `gifters.get(gifter_user_id, window=...)`: one gifter in depth
  (`GET /v1/gifters/{gifter_user_id}`).
- `live.board(scope=..., roster_status=..., group=...)`: the watchlist's live board
  (`GET /v1/live/board`).
- A followed creator's LIVE page and PK battles, each taking `scope` or `from_` + `to`:
  `live.creator(uid)` (`GET /v1/creators/{uid}/live`), `live.battles(uid)`,
  `live.battle(uid, battle_id)` and `live.rivals(uid)`.
- Paged gift breakdowns with generators: `live.gifter_gifts(uid, gifter_id)` /
  `live.iter_gifter_gifts(...)` (`GET /v1/creators/{uid}/gifters/{gifter_id}/gifts`) and
  `live.gift_senders(uid, gift_id)` / `live.iter_gift_senders(...)`
  (`GET /v1/creators/{uid}/gifts/{gift_id}/senders`).
- `TokTokDataError.is_plan_limit`: `403` with code `module_not_entitled` or
  `history_window_exceeded` (the latter's `details` carry `historyWindowDays` and
  `requiredTier`).
- Alert event types `diamond_spike` and `trend_new` in `AlertEventType` / `AlertRuleInput`.
- `toktokdata.Teaser`, the `teaser` block `{rows, total, requiredTier}` of tables reserved for
  a higher plan, and the literal types `LiveScope`, `BoardScope` and `RosterStatus`
  (in `toktokdata._types`).

### Notes

- `from` is a Python keyword, so the start of a custom range is the argument `from_`; it is
  sent as the query parameter `from`.
- A `401` for a suspended or deleted account carries code `account_suspended` or
  `account_deleted`; `is_unauthorized` covers both.

## 0.1.0

First release: a synchronous client for every public route of the toktokdata.live API
(rankings, creators, agencies, insights, videos, trends, gifts, gifters, LIVE sessions,
alerts, exports, account) with API-key auth, retries that honour `Retry-After`, waiting on
`202` reads, cursor pagination generators, `TokTokDataError` with helper properties,
`PendingTimeoutError`, `X-RateLimit-*` info (`last_rate_limit`), webhook signature helpers
(`verify_webhook`, `sign_webhook`) and a pluggable `Transport`. No runtime dependencies.
