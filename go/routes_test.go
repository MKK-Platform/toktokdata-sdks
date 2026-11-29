package toktokdata

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

// Tests for the routes and helpers added in v0.2.0.

func requestURL(c call) string {
	if c.query == "" {
		return c.path
	}
	return c.path + "?" + c.query
}

func TestVersion(t *testing.T) {
	if Version != "0.2.0" {
		t.Fatalf("Version = %q, want 0.2.0", Version)
	}
}

func TestNewRoutes(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		okData(w)
	})
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	steps := []func() (*Response, error){
		func() (*Response, error) { return c.Agencies.Stats(ctx, nil) },
		func() (*Response, error) { return c.Agencies.Stats(ctx, &AgenciesStatsParams{Region: "VN"}) },
		func() (*Response, error) {
			return c.Trends.Get(ctx, "hashtag", "#SEAGames31", &TrendGetParams{Region: "VN"})
		},
		func() (*Response, error) { return c.Trends.Get(ctx, "sound", "a/b c", nil) },
		func() (*Response, error) { return c.Gifters.Get(ctx, "@minh", &GifterGetParams{Window: "30d"}) },
		func() (*Response, error) { return c.Gifters.Get(ctx, "6987/x", nil) },
		func() (*Response, error) { return c.Live.Board(ctx, nil) },
		func() (*Response, error) {
			return c.Live.Board(ctx, &LiveBoardParams{Scope: "7d", RosterStatus: "active", Group: "g 1"})
		},
		func() (*Response, error) {
			return c.Live.Creator(ctx, "@linh.live", &LiveCreatorParams{Scope: "today"})
		},
		func() (*Response, error) {
			return c.Live.Creator(ctx, "linh.live", &LiveCreatorParams{From: "2026-11-01T00:00:00+07:00", To: "2026-11-02T00:00:00Z"})
		},
		func() (*Response, error) { return c.Live.Battles(ctx, "a b", &LiveBattlesParams{Scope: "30d"}) },
		func() (*Response, error) { return c.Live.Battle(ctx, "@linh.live", "b/1") },
		func() (*Response, error) { return c.Live.Rivals(ctx, "linh.live", nil) },
		func() (*Response, error) {
			return c.Live.Rivals(ctx, "linh.live", &LiveRivalsParams{Scope: "all", From: "2026-10-01", To: "2026-11-01"})
		},
		func() (*Response, error) {
			return c.Live.GifterGifts(ctx, "linh.live", "6987 1", &LiveGifterGiftsParams{Scope: "7d", Cursor: "c1", Limit: 20})
		},
		func() (*Response, error) {
			return c.Live.GiftSenders(ctx, "@linh.live", "5655", &LiveGiftSendersParams{From: "2026-11-01T00:00:00Z", To: "2026-11-02T00:00:00Z", Limit: 100})
		},
		func() (*Response, error) { return c.Live.GiftSenders(ctx, "linh.live", "a?b", nil) },
	}
	want := []string{
		"/v1/agencies/stats",
		"/v1/agencies/stats?region=VN",
		"/v1/trends/hashtag/SEAGames31?region=VN",
		"/v1/trends/sound/a%2Fb%20c",
		"/v1/gifters/minh?window=30d",
		"/v1/gifters/6987%2Fx",
		"/v1/live/board",
		"/v1/live/board?group=g+1&rosterStatus=active&scope=7d",
		"/v1/creators/linh.live/live?scope=today",
		"/v1/creators/linh.live/live?from=2026-11-01T00%3A00%3A00%2B07%3A00&to=2026-11-02T00%3A00%3A00Z",
		"/v1/creators/a%20b/battles?scope=30d",
		"/v1/creators/linh.live/battles/b%2F1",
		"/v1/creators/linh.live/rivals",
		"/v1/creators/linh.live/rivals?from=2026-10-01&scope=all&to=2026-11-01",
		"/v1/creators/linh.live/gifters/6987%201/gifts?cursor=c1&limit=20&scope=7d",
		"/v1/creators/linh.live/gifts/5655/senders?from=2026-11-01T00%3A00%3A00Z&limit=100&to=2026-11-02T00%3A00%3A00Z",
		"/v1/creators/linh.live/gifts/a%3Fb/senders",
	}
	if len(steps) != len(want) {
		t.Fatalf("test table: %d steps, %d URLs", len(steps), len(want))
	}
	for i, step := range steps {
		resp, err := step()
		if err != nil {
			t.Fatalf("step %d: %v", i, err)
		}
		if resp.StatusCode != http.StatusOK || len(resp.Data) == 0 {
			t.Fatalf("step %d: status %d, data %s", i, resp.StatusCode, resp.Data)
		}
	}
	calls := assertCalls(t, f, len(want))
	for i, wantURL := range want {
		if calls[i].method != http.MethodGet {
			t.Errorf("request %d method = %s, want GET", i, calls[i].method)
		}
		if got := requestURL(calls[i]); got != wantURL {
			t.Errorf("request %d = %q, want %q", i, got, wantURL)
		}
	}
}

func TestNewRoutesRequiredParameters(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		okData(w)
	})
	c, _ := newTestClient(t, f)
	ctx := context.Background()
	checks := map[string]error{}
	_, checks["Trends.Get(no type)"] = c.Trends.Get(ctx, "", "SEAGames31", nil)
	_, checks["Trends.Get(no id)"] = c.Trends.Get(ctx, "hashtag", " ", nil)
	_, checks["Trends.Get(#)"] = c.Trends.Get(ctx, "hashtag", "#", nil)
	_, checks["Gifters.Get"] = c.Gifters.Get(ctx, "", nil)
	_, checks["Gifters.Get(@)"] = c.Gifters.Get(ctx, "@", nil)
	_, checks["Live.Creator"] = c.Live.Creator(ctx, "", nil)
	_, checks["Live.Battles"] = c.Live.Battles(ctx, "@", nil)
	_, checks["Live.Battle(no uid)"] = c.Live.Battle(ctx, "", "b1")
	_, checks["Live.Battle(no id)"] = c.Live.Battle(ctx, "linh.live", "")
	_, checks["Live.Rivals"] = c.Live.Rivals(ctx, " ", nil)
	_, checks["Live.GifterGifts(no uid)"] = c.Live.GifterGifts(ctx, "", "6987", nil)
	_, checks["Live.GifterGifts(no gifter)"] = c.Live.GifterGifts(ctx, "linh.live", "", nil)
	_, checks["Live.GiftSenders(no uid)"] = c.Live.GiftSenders(ctx, "", "5655", nil)
	_, checks["Live.GiftSenders(no gift)"] = c.Live.GiftSenders(ctx, "linh.live", " ", nil)
	for name, err := range checks {
		if err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
	it := c.Live.GiftSendersIter(ctx, "linh.live", "", nil)
	if it.Next() || it.Err() == nil {
		t.Errorf("GiftSendersIter without a gift id: Next = true or Err = nil")
	}
	assertCalls(t, f, 0)
}

func TestGiftBreakdownIterators(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		switch r.URL.Query().Get("cursor") {
		case "":
			writeJSON(w, http.StatusOK, `{"data":{"items":[{"id":"a"},{"id":"b"}],"nextCursor":"c2","teaser":null},"provenance":{}}`)
		case "c2":
			writeJSON(w, http.StatusOK, `{"data":{"items":[{"id":"c"}],"nextCursor":null,"teaser":null},"provenance":{}}`)
		default:
			writeJSON(w, http.StatusBadRequest, `{"code":"invalid_cursor","message":"Bad cursor."}`)
		}
	})
	c, _ := newTestClient(t, f)
	ctx := context.Background()
	giftsParams := &LiveGifterGiftsParams{Scope: "today", Limit: 2}
	sendersParams := &LiveGiftSendersParams{Scope: "today", Limit: 2}
	iters := []*PageIterator{
		c.Live.GifterGiftsIter(ctx, "@linh.live", "6987", giftsParams),
		c.Live.GiftSendersIter(ctx, "linh.live", "5655", sendersParams),
	}
	for i, it := range iters {
		var ids []string
		pages := 0
		for it.Next() {
			pages++
			for _, raw := range it.Page().Items() {
				var item struct {
					ID string `json:"id"`
				}
				if err := json.Unmarshal(raw, &item); err != nil {
					t.Fatalf("iterator %d: item: %v", i, err)
				}
				ids = append(ids, item.ID)
			}
		}
		if err := it.Err(); err != nil {
			t.Fatalf("iterator %d: Err: %v", i, err)
		}
		if pages != 2 || strings.Join(ids, ",") != "a,b,c" {
			t.Errorf("iterator %d: pages = %d, ids = %v", i, pages, ids)
		}
	}
	if giftsParams.Cursor != "" || sendersParams.Cursor != "" {
		t.Fatalf("the caller's params were changed: %+v, %+v", giftsParams, sendersParams)
	}
	want := []string{
		"/v1/creators/linh.live/gifters/6987/gifts?limit=2&scope=today",
		"/v1/creators/linh.live/gifters/6987/gifts?cursor=c2&limit=2&scope=today",
		"/v1/creators/linh.live/gifts/5655/senders?limit=2&scope=today",
		"/v1/creators/linh.live/gifts/5655/senders?cursor=c2&limit=2&scope=today",
	}
	calls := assertCalls(t, f, len(want))
	for i, wantURL := range want {
		if got := requestURL(calls[i]); got != wantURL {
			t.Errorf("request %d = %q, want %q", i, got, wantURL)
		}
	}
}

func TestTeaserDecode(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		if n == 1 {
			writeJSON(w, http.StatusOK, `{"data":{"items":[],"nextCursor":null,"total":12,"teaser":{"rows":5,"total":12,"requiredTier":"pro"}},"provenance":{}}`)
			return
		}
		writeJSON(w, http.StatusOK, `{"data":{"items":[],"nextCursor":null,"total":12,"teaser":null},"provenance":{}}`)
	})
	c, _ := newTestClient(t, f)
	ctx := context.Background()
	type page struct {
		Teaser *Teaser `json:"teaser"`
	}

	resp, err := c.Live.GiftSenders(ctx, "linh.live", "5655", nil)
	if err != nil {
		t.Fatal(err)
	}
	var capped page
	if err := resp.Decode(&capped); err != nil {
		t.Fatalf("Decode: %v", err)
	}
	if capped.Teaser == nil || *capped.Teaser != (Teaser{Rows: 5, Total: 12, RequiredTier: "pro"}) {
		t.Fatalf("teaser = %+v", capped.Teaser)
	}

	resp, err = c.Live.GiftSenders(ctx, "linh.live", "5655", nil)
	if err != nil {
		t.Fatal(err)
	}
	var full page
	if err := resp.Decode(&full); err != nil {
		t.Fatalf("Decode: %v", err)
	}
	if full.Teaser != nil {
		t.Fatalf("teaser = %+v, want nil", full.Teaser)
	}
}

func TestIsPlanLimit(t *testing.T) {
	cases := []struct {
		status int
		body   string
		want   bool
	}{
		{403, `{"code":"module_not_entitled","message":"The plan does not include battles.","retryable":false}`, true},
		{403, `{"code":"history_window_exceeded","message":"Older than your plan's 7-day history window.","retryable":false,"historyWindowDays":7,"requiredTier":"pro"}`, true},
		{403, `{"code":"insufficient_scope","message":"Needs live:read.","retryable":false}`, false},
		{401, `{"code":"module_not_entitled","message":"Odd status.","retryable":false}`, false},
		{402, `{"code":"credit_cap_exceeded","message":"Out of credits.","retryable":false}`, false},
		{404, `{"code":"not_found","message":"Not followed.","retryable":false}`, false},
	}
	for _, tc := range cases {
		status, body := tc.status, tc.body
		f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
			writeJSON(w, status, body)
		})
		c, _ := newTestClient(t, f)
		_, err := c.Live.Battle(context.Background(), "linh.live", "b1")
		if err == nil {
			t.Fatalf("status %d: want an error", tc.status)
		}
		if got := IsPlanLimit(err); got != tc.want {
			t.Errorf("status %d %s: IsPlanLimit = %v, want %v", tc.status, body, got, tc.want)
		}
		if got := IsPlanLimit(fmt.Errorf("wrapped: %w", err)); got != tc.want {
			t.Errorf("status %d: IsPlanLimit does not see through wrapping", tc.status)
		}
		if tc.want && !IsForbidden(err) {
			t.Errorf("status %d: a plan limit must also be IsForbidden", tc.status)
		}
		// 4xx answers are never retried.
		assertCalls(t, f, 1)
	}
	if IsPlanLimit(nil) || IsPlanLimit(errors.New("plain")) {
		t.Error("IsPlanLimit must be false for nil and non-API errors")
	}
}

func TestHistoryWindowExceededDetails(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusForbidden, `{"code":"history_window_exceeded","message":"Older than your plan's 7-day history window.","requestId":"req-9","retryable":false,"historyWindowDays":7,"requiredTier":"starter"}`)
	})
	c, _ := newTestClient(t, f)
	_, err := c.Live.Session(context.Background(), "old-session")
	apiErr, ok := AsAPIError(err)
	if !ok {
		t.Fatalf("err = %v, want *APIError", err)
	}
	if apiErr.Code != CodeHistoryWindowExceeded || apiErr.RequestID != "req-9" {
		t.Fatalf("unexpected error fields: %+v", apiErr)
	}
	if days, _ := apiErr.Details["historyWindowDays"].(float64); days != 7 {
		t.Errorf("historyWindowDays = %v", apiErr.Details["historyWindowDays"])
	}
	if tier, _ := apiErr.Details["requiredTier"].(string); tier != "starter" {
		t.Errorf("requiredTier = %v", apiErr.Details["requiredTier"])
	}
	if !IsPlanLimit(err) {
		t.Error("IsPlanLimit = false")
	}
}

func TestAccountCodesAreUnauthorized(t *testing.T) {
	for _, code := range []string{CodeAccountSuspended, CodeAccountDeleted} {
		body := `{"code":"` + code + `","message":"The account cannot use the API.","retryable":false}`
		f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
			writeJSON(w, http.StatusUnauthorized, body)
		})
		c, _ := newTestClient(t, f)
		_, err := c.Live.Board(context.Background(), nil)
		if !IsUnauthorized(err) {
			t.Errorf("%s: IsUnauthorized = false for %v", code, err)
		}
		if IsForbidden(err) || IsPlanLimit(err) || IsPaymentRequired(err) {
			t.Errorf("%s: other helpers must be false", code)
		}
		if apiErr, ok := AsAPIError(err); !ok || apiErr.Code != code || apiErr.Status != http.StatusUnauthorized {
			t.Errorf("%s: err = %#v", code, err)
		}
		assertCalls(t, f, 1)
	}
	if CodeAccountSuspended != "account_suspended" || CodeAccountDeleted != "account_deleted" {
		t.Error("account code constants changed")
	}
}

func TestAlertEventTypes(t *testing.T) {
	// The eventTypes enum of the alert rule body in openapi/openapi.json.
	want := []string{
		"gift", "envelope", "goodyBag", "live_start", "live_end", "host_quiet",
		"league_change", "diamond_target", "follower_milestone", "diamond_spike",
		"trend_new", "*",
	}
	got := []string{
		AlertEventGift, AlertEventEnvelope, AlertEventGoodyBag, AlertEventLiveStart,
		AlertEventLiveEnd, AlertEventHostQuiet, AlertEventLeagueChange,
		AlertEventDiamondTarget, AlertEventFollowerMilestone, AlertEventDiamondSpike,
		AlertEventTrendNew, AlertEventAll,
	}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("event types = %v, want %v", got, want)
	}

	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusCreated, `{"id":"r1","eventTypes":["diamond_spike","trend_new"]}`)
	})
	c, _ := newTestClient(t, f)
	_, err := c.Alerts.CreateRule(context.Background(), &AlertRuleParams{
		Name:       "Spikes and new trends",
		Scope:      "any",
		EventTypes: []string{AlertEventDiamondSpike, AlertEventTrendNew},
	})
	if err != nil {
		t.Fatalf("CreateRule: %v", err)
	}
	calls := assertCalls(t, f, 1)
	if !strings.Contains(calls[0].body, `"eventTypes":["diamond_spike","trend_new"]`) {
		t.Fatalf("body = %s", calls[0].body)
	}
}
