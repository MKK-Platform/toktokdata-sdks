# Changelog

All notable changes to `@toktokdata.live/mcp`. The project follows
[semantic versioning](https://semver.org/).

## 0.3.1

### Added

- Listed in the official [MCP Registry](https://registry.modelcontextprotocol.io) as
  `io.github.MKK-Platform/toktokdata`: `mcpName` in `package.json` and `server.json`
  (MKK-Platform/mkplatform#643). No change to the tools.

## 0.3.0

### Added

- `live_creators`: LIVE history by creator (`GET /v1/live/creators`, `live:read`); 41 tools in all.
- `live_sessions` takes the history filters and sort: `scope` (`1h`, `today`, `7d`, `30d`, `all`,
  `range`), `from` / `to` (local days `YYYY-MM-DD` or ISO 8601 instants), `q`, `status`,
  `minDuration`, `minDiamonds`, `sort` and `order` (`live_creators` takes the same).

### Changed

- Requires `@toktokdata.live/sdk` 0.3.0.
- A `403 insufficient_scope` names the scope the API reports in `requiredScope` when it sends one.
- A refused shopping board names both scopes it needs (`rank:read` and `shop:read`), not only `rank:read`.
- `429 request_interval_exceeded` explains the plan's gap between requests; the server instructions say
  to space calls out on Free, Starter and Pro.
- Docs: the plan limits of D78 (one request every 30 / 15 / 7 s on Free / Starter / Pro, answered
  `429 request_interval_exceeded`; key caps and lifetimes); Enterprise is retired, Agency has
  unlimited history.

## 0.2.0

### Added

- Ten read-only tools (40 in all):
  - `live_board`: the watchlist's live board (`GET /v1/live/board`, `live:read`).
  - `creators_live`: a followed creator's LIVE page (`GET /v1/creators/{uid}/live`, `live:read`).
  - `creators_battles`, `creators_battle`, `creators_rivals`: PK battles, one battle's log and PK
    rivals (`live:read`).
  - `creators_gifter_gifts`, `creators_gift_senders`: what one gifter sent a creator and who sent
    one gift, paged (`gifter:read`).
  - `gifters_get`: one gifter in depth (`gifter:read`).
  - `trends_get`: one trend with its 90-day history (`trend:read`).
  - `agencies_stats`: counts and bands over the agency directory (`creator:read`).
- The creator LIVE tools take `scope` (`live`, `1h`, `today`, `7d`, `30d`, `all`) or a custom
  `from` + `to` (ISO 8601); `live_board` takes `scope` `today`, `7d` or `30d`.
- Clear tool errors for `403 history_window_exceeded` (names the plan's history window in days and
  the tier whose window reaches the data) and for `401 account_suspended` / `account_deleted`.
  `403 module_not_entitled` names the required tier when the API sends it.

### Changed

- Depends on `@toktokdata.live/sdk` `^0.2.0`.
- Tool descriptions of `trends_list`, `gifters_list`, `creators_gifters` and `live_session` follow
  the API: trend lifecycle `status` and `dropped`, the `teaser` block below the Pro plan (instead of
  "needs the Pro plan"), and the history window on sessions. The server instructions explain that
  plan limits come back as data.

## 0.1.0

First release: a local stdio MCP server with 30 read-only tools over the public GET routes of the
toktokdata.live API (rankings, creators, agencies, insights, videos, trends, gifts, gifters, LIVE
sessions, account), scope and credit hints in every description, waiting on `202` reads and
actionable error messages for missing keys, 401, 402, 403, 404 and 429.
