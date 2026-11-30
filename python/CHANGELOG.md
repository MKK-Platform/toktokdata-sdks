# Changelog

All notable changes to the `toktokdata` Python package. The project follows
[semantic versioning](https://semver.org/); the API path `/v1` only grows compatibly.

## Unreleased

### Added

- `last_rate_limit.interval`: the plan's gap between two requests (`X-RateLimit-Interval`).

### Changed

- Docs: the plan limits of D78 (one request every 30 / 15 / 7 s on Free / Starter / Pro, answered
  `429 request_interval_exceeded`; key caps and lifetimes); Enterprise is retired, Agency has
  unlimited history; `live:stream` playback is not enabled yet (`503 live_playback_not_configured`).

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
