import { describe, expect, it } from "vitest";
import { TokTokDataError } from "../src/index.js";
import { client, json, mockFetch, ok } from "./helpers.js";

/** Calls `run` against a mock that answers `{data: {}}` and returns the one request it made. */
async function one(run: (c: ReturnType<typeof client>) => Promise<unknown>) {
  const { fetch, calls } = mockFetch(ok());
  await run(client(fetch));
  expect(calls).toHaveLength(1);
  const call = calls[0]!;
  return { method: call.method, path: call.url.pathname, query: Object.fromEntries(call.url.searchParams), search: call.url.search };
}

describe("0.2.0 routes", () => {
  it("agencies.stats", async () => {
    expect(await one((c) => c.agencies.stats())).toMatchObject({ method: "GET", path: "/v1/agencies/stats", search: "" });
    expect((await one((c) => c.agencies.stats({ region: "VN" }))).query).toEqual({ region: "VN" });
  });

  it("trends.get escapes the id and drops a hashtag's #", async () => {
    const r = await one((c) => c.trends.get("hashtag", "#SEAGames31", { region: "VN" }));
    expect(r).toMatchObject({ method: "GET", path: "/v1/trends/hashtag/SEAGames31", query: { region: "VN" } });
    const s = await one((c) => c.trends.get("sound", "73/00?a b"));
    expect(s.path).toBe("/v1/trends/sound/73%2F00%3Fa%20b");
    expect(s.search).toBe("");
  });

  it("gifters.get takes an id or a handle and the window", async () => {
    const r = await one((c) => c.gifters.get("@minh.gifts", { window: "30d" }));
    expect(r).toMatchObject({ method: "GET", path: "/v1/gifters/minh.gifts", query: { window: "30d" } });
    expect((await one((c) => c.gifters.get("6987001122334455667"))).path).toBe("/v1/gifters/6987001122334455667");
  });

  it("live.board sends scope, rosterStatus and group", async () => {
    const r = await one((c) => c.live.board({ scope: "7d", rosterStatus: "active", group: "g 1" }));
    expect(r).toMatchObject({ method: "GET", path: "/v1/live/board", query: { scope: "7d", rosterStatus: "active", group: "g 1" } });
    expect((await one((c) => c.live.board())).search).toBe("");
  });

  it("live.creator encodes scope and a custom from/to (strings or Dates)", async () => {
    const r = await one((c) => c.live.creator("@linh.live", { scope: "today" }));
    expect(r).toMatchObject({ method: "GET", path: "/v1/creators/linh.live/live", query: { scope: "today" } });
    const custom = await one((c) =>
      c.live.creator("linh.live", { from: new Date("2026-11-22T17:00:00Z"), to: "2026-11-23T00:00:00+07:00" }),
    );
    expect(custom.query).toEqual({ from: "2026-11-22T17:00:00.000Z", to: "2026-11-23T00:00:00+07:00" });
    expect(custom.search).toBe("?from=2026-11-22T17%3A00%3A00.000Z&to=2026-11-23T00%3A00%3A00%2B07%3A00");
  });

  it("live.battles, live.battle and live.rivals", async () => {
    const list = await one((c) => c.live.battles("linh.live", { scope: "30d" }));
    expect(list).toMatchObject({ method: "GET", path: "/v1/creators/linh.live/battles", query: { scope: "30d" } });
    const battle = await one((c) => c.live.battle("@linh.live", "77/11"));
    expect(battle).toMatchObject({ method: "GET", path: "/v1/creators/linh.live/battles/77%2F11", search: "" });
    const rivals = await one((c) => c.live.rivals("linh.live", { from: "2026-11-01T00:00:00Z", to: "2026-11-02T00:00:00Z" }));
    expect(rivals).toMatchObject({
      method: "GET",
      path: "/v1/creators/linh.live/rivals",
      query: { from: "2026-11-01T00:00:00Z", to: "2026-11-02T00:00:00Z" },
    });
  });

  it("live.gifterGifts and live.giftSenders", async () => {
    const gifts = await one((c) => c.live.gifterGifts("@linh.live", "6987 0011", { scope: "all", cursor: "c1", limit: 100 }));
    expect(gifts).toMatchObject({
      method: "GET",
      path: "/v1/creators/linh.live/gifters/6987%200011/gifts",
      query: { scope: "all", cursor: "c1", limit: "100" },
    });
    const senders = await one((c) => c.live.giftSenders("linh.live", "5655", { scope: "1h", cursor: null }));
    expect(senders).toMatchObject({ method: "GET", path: "/v1/creators/linh.live/gifts/5655/senders", query: { scope: "1h" } });
  });

  it("rejects empty path params before calling", async () => {
    const { fetch, calls } = mockFetch(ok());
    const c = client(fetch);
    expect(() => c.live.battle("linh.live", " ")).toThrow(TypeError);
    expect(() => c.trends.get("hashtag", "#")).toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });

  it("iterGifterGifts and iterGiftSenders follow nextCursor and keep the scope", async () => {
    const page = (cursor: string | null) =>
      ok({ items: [{ giftId: "5655" }], nextCursor: cursor, total: 3, scope: "7d", sessions: { inScope: 2, withBreakdown: 2 }, teaser: null });
    const { fetch, calls } = mockFetch(page("c1"), page("c2"), page(null), page("x1"), page(null));
    const c = client(fetch);
    let pages = 0;
    for await (const p of c.live.iterGifterGifts("linh.live", "6987", { scope: "7d", limit: 1 })) {
      expect(p.data.items[0]!.giftId).toBe("5655");
      pages++;
    }
    expect(pages).toBe(3);
    expect(calls.slice(0, 3).map((x) => x.url.searchParams.get("cursor"))).toEqual([null, "c1", "c2"]);
    expect(calls.slice(0, 3).every((x) => x.url.searchParams.get("scope") === "7d")).toBe(true);

    let senderPages = 0;
    for await (const _ of c.live.iterGiftSenders("linh.live", "5655", {}, { maxPages: 5 })) senderPages++;
    expect(senderPages).toBe(2);
    expect(calls[3]!.url.pathname).toBe("/v1/creators/linh.live/gifts/5655/senders");
    expect(calls[4]!.url.searchParams.get("cursor")).toBe("x1");
  });

  it("returns the teaser block and trend lifecycle fields as data", async () => {
    const { fetch } = mockFetch(
      ok({ gifters: [{ gifterId: "1" }], teaser: { rows: 5, total: 42, requiredTier: "pro" } }),
      ok({ region: "US", trends: [{ trendType: "hashtag", trendId: "x", status: "cooling", category: "sports" }], dropped: [] }),
    );
    const c = client(fetch);
    const gifters = await c.gifters.list();
    expect(gifters.data.teaser?.requiredTier).toBe("pro");
    const trends = await c.trends.list();
    expect(trends.data.trends[0]!.status).toBe("cooling");
  });
});

describe("0.2.0 errors", () => {
  const fail = async (status: number, body: unknown) => {
    const { fetch } = mockFetch(json(status, body));
    return (await client(fetch).live.session("s1").catch((e: unknown) => e)) as TokTokDataError;
  };

  it("isPlanLimit for history_window_exceeded, with the window and tier in details", async () => {
    const e = await fail(403, {
      code: "history_window_exceeded",
      message: "This session started before the plan's 7-day history window.",
      historyWindowDays: 7,
      requiredTier: "starter",
      retryable: false,
    });
    expect(e).toBeInstanceOf(TokTokDataError);
    expect(e.isPlanLimit).toBe(true);
    expect(e.isForbidden).toBe(true);
    expect(e.details?.historyWindowDays).toBe(7);
    expect(e.details?.requiredTier).toBe("starter");
  });

  it("isPlanLimit for module_not_entitled, not for insufficient_scope or other statuses", async () => {
    expect((await fail(403, { code: "module_not_entitled", message: "Needs Pro." })).isPlanLimit).toBe(true);
    const scope = await fail(403, { code: "insufficient_scope", message: "Needs live:read." });
    expect(scope.isPlanLimit).toBe(false);
    expect(scope.isForbidden).toBe(true);
    expect((await fail(402, { code: "module_not_entitled", message: "odd" })).isPlanLimit).toBe(false);
  });

  it("account_suspended and account_deleted are isUnauthorized", async () => {
    for (const code of ["account_suspended", "account_deleted"]) {
      const e = await fail(401, { code, message: "The account is not active." });
      expect(e.isUnauthorized, code).toBe(true);
      expect(e.code).toBe(code);
      expect(e.isPlanLimit).toBe(false);
    }
  });
});

describe("0.3.0 routes", () => {
  it("live.sessions sends the history filters and sort", async () => {
    const r = await one((c) =>
      c.live.sessions({
        creatorUniqueId: "linh.live",
        scope: "range",
        from: "2026-11-01",
        to: new Date("2026-11-08T00:00:00Z"),
        q: "@linh",
        status: "ended",
        minDuration: 600,
        minDiamonds: 100,
        sort: "diamonds",
        order: "asc",
        cursor: "c1",
        limit: 20,
      }),
    );
    expect(r).toMatchObject({ method: "GET", path: "/v1/live/sessions" });
    expect(r.query).toEqual({
      creatorUniqueId: "linh.live",
      scope: "range",
      from: "2026-11-01",
      to: "2026-11-08T00:00:00.000Z",
      q: "@linh",
      status: "ended",
      minDuration: "600",
      minDiamonds: "100",
      sort: "diamonds",
      order: "asc",
      cursor: "c1",
      limit: "20",
    });
    expect((await one((c) => c.live.sessions())).search).toBe("");
  });

  it("iterSessions keeps the filters across pages", async () => {
    const page = (cursor: string | null) => ok({ items: [{ id: "s" }], nextCursor: cursor });
    const { fetch, calls } = mockFetch(page("c1"), page(null));
    let pages = 0;
    for await (const _ of client(fetch).live.iterSessions({ scope: "7d", sort: "peak", status: "live" })) pages++;
    expect(pages).toBe(2);
    expect(calls.map((x) => x.url.searchParams.get("cursor"))).toEqual([null, "c1"]);
    expect(calls.every((x) => x.url.searchParams.get("sort") === "peak" && x.url.searchParams.get("scope") === "7d")).toBe(true);
  });

  it("live.creators summarizes LIVE history by creator", async () => {
    const r = await one((c) =>
      c.live.creators({ scope: "30d", q: "linh", status: "live", minDiamonds: 1000, sort: "sessions", order: "desc" }),
    );
    expect(r).toMatchObject({
      method: "GET",
      path: "/v1/live/creators",
      query: { scope: "30d", q: "linh", status: "live", minDiamonds: "1000", sort: "sessions", order: "desc" },
    });
    expect((await one((c) => c.live.creators())).search).toBe("");
    const { fetch } = mockFetch(
      ok({ items: [{ handle: "linh.live", isLive: false, sessions: 2, days: [null] }], from: "2026-10-30", to: "2026-11-01", timeZone: "Asia/Ho_Chi_Minh", historyWindowDays: 365, historyTruncated: false }),
    );
    const { data } = await client(fetch).live.creators();
    expect(data.items[0]!.sessions).toBe(2);
    expect(data.timeZone).toBe("Asia/Ho_Chi_Minh");
  });

  it("exports.create accepts the trends dataset", async () => {
    const { fetch, calls } = mockFetch(json(201, { id: "j1", dataset: "trends", status: "ready" }));
    const job = await client(fetch).exports.create({ dataset: "trends", format: "csv", region: "US" });
    expect(job.dataset).toBe("trends");
    expect(JSON.parse(calls[0]!.body!)).toEqual({ dataset: "trends", format: "csv", region: "US" });
  });
});

describe("0.3.0 errors", () => {
  it("requiredScope names the scope an insufficient_scope answer misses", async () => {
    const { fetch } = mockFetch(
      json(403, { code: "insufficient_scope", message: "This API key does not have the required scope `rank:read`.", requiredScope: "rank:read", retryable: false }),
    );
    const e = (await client(fetch)
      .exports.create({ dataset: "rankings", format: "csv", board: "daily" })
      .catch((x: unknown) => x)) as TokTokDataError;
    expect(e.isForbidden).toBe(true);
    expect(e.requiredScope).toBe("rank:read");
    expect(e.details?.requiredScope).toBe("rank:read");
  });

  it("requiredScope is undefined without the field", async () => {
    const { fetch } = mockFetch(json(403, { code: "module_not_entitled", message: "Needs Pro." }));
    const e = (await client(fetch).live.session("s1").catch((x: unknown) => x)) as TokTokDataError;
    expect(e.requiredScope).toBeUndefined();
  });

  it("live_playback_limit_exceeded is a 429 with Retry-After", async () => {
    const { fetch, calls } = mockFetch(
      json(429, { code: "live_playback_limit_exceeded", message: "Your plan allows 2 new LIVE video lookups per minute.", retryable: true }, { "retry-after": "17" }),
    );
    const e = (await client(fetch, { maxRetries: 0 }).live.playback("linh.live").catch((x: unknown) => x)) as TokTokDataError;
    expect(e.isRateLimited).toBe(true);
    expect(e.code).toBe("live_playback_limit_exceeded");
    expect(e.retryAfter).toBe(17);
    expect(calls).toHaveLength(1);
  });
});
