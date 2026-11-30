package toktokdata

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"
)

// Tests for the routes and fields added in v0.3.0.

func TestLiveHistoryRoutes(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		okData(w)
	})
	c, _ := newTestClient(t, f)
	ctx := context.Background()

	steps := []func() (*Response, error){
		func() (*Response, error) { return c.Live.Sessions(ctx, nil) },
		func() (*Response, error) {
			return c.Live.Sessions(ctx, &LiveSessionsParams{
				CreatorUniqueID: "@linh.live",
				Scope:           "range",
				From:            "2026-11-01",
				To:              "2026-11-07",
				Q:               "@linh",
				Status:          "ended",
				MinDuration:     600,
				MinDiamonds:     100,
				Sort:            "diamonds",
				Order:           "asc",
				Cursor:          "c1",
				Limit:           20,
			})
		},
		func() (*Response, error) { return c.Live.Creators(ctx, nil) },
		func() (*Response, error) {
			return c.Live.Creators(ctx, &LiveCreatorsParams{
				Scope:       "30d",
				Q:           "linh",
				Status:      "live",
				MinDiamonds: 1000,
				Sort:        "sessions",
				Order:       "desc",
			})
		},
		func() (*Response, error) {
			return c.Live.Creators(ctx, &LiveCreatorsParams{
				CreatorUniqueID: "linh.live",
				From:            "2026-11-01T00:00:00+07:00",
				To:              "2026-11-02T00:00:00Z",
			})
		},
	}
	want := []string{
		"/v1/live/sessions",
		"/v1/live/sessions?creatorUniqueId=linh.live&cursor=c1&from=2026-11-01&limit=20&minDiamonds=100&minDuration=600&order=asc&q=%40linh&scope=range&sort=diamonds&status=ended&to=2026-11-07",
		"/v1/live/creators",
		"/v1/live/creators?minDiamonds=1000&order=desc&q=linh&scope=30d&sort=sessions&status=live",
		"/v1/live/creators?creatorUniqueId=linh.live&from=2026-11-01T00%3A00%3A00%2B07%3A00&to=2026-11-02T00%3A00%3A00Z",
	}
	if len(steps) != len(want) {
		t.Fatalf("test table: %d steps, %d URLs", len(steps), len(want))
	}
	for i, step := range steps {
		if _, err := step(); err != nil {
			t.Fatalf("step %d: %v", i, err)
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

func TestSessionsIterKeepsFilters(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		if n == 1 {
			writeJSON(w, http.StatusOK, `{"data":{"items":[{"id":"s1"}],"nextCursor":"c1"}}`)
			return
		}
		writeJSON(w, http.StatusOK, `{"data":{"items":[{"id":"s2"}],"nextCursor":null}}`)
	})
	c, _ := newTestClient(t, f)
	it := c.Live.SessionsIter(context.Background(), &LiveSessionsParams{Scope: "7d", Sort: "peak", Status: "live"})
	pages := 0
	for it.Next() {
		pages++
	}
	if it.Err() != nil || pages != 2 {
		t.Fatalf("pages = %d, err = %v", pages, it.Err())
	}
	want := []string{
		"/v1/live/sessions?scope=7d&sort=peak&status=live",
		"/v1/live/sessions?cursor=c1&scope=7d&sort=peak&status=live",
	}
	calls := assertCalls(t, f, len(want))
	for i, wantURL := range want {
		if got := requestURL(calls[i]); got != wantURL {
			t.Errorf("request %d = %q, want %q", i, got, wantURL)
		}
	}
}

func TestExportTrendsDataset(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusCreated, `{"id":"exp-1","dataset":"trends","format":"csv","status":"ready"}`)
	})
	c, _ := newTestClient(t, f)
	resp, err := c.Exports.Create(context.Background(), &ExportCreateParams{Dataset: "trends", Format: "csv", Region: "US"})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("StatusCode = %d", resp.StatusCode)
	}
	calls := assertCalls(t, f, 1)
	var body map[string]any
	if err := json.Unmarshal([]byte(calls[0].body), &body); err != nil {
		t.Fatalf("body %q: %v", calls[0].body, err)
	}
	if body["dataset"] != "trends" || body["format"] != "csv" || body["region"] != "US" || len(body) != 3 {
		t.Errorf("body = %v", body)
	}
}

func TestRequiredScope(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusForbidden, `{"code":"insufficient_scope","message":"This API key does not have the required scope `+"`rank:read`"+`.","retryable":false,"requiredScope":"rank:read"}`)
	})
	c, _ := newTestClient(t, f)
	_, err := c.Exports.Create(context.Background(), &ExportCreateParams{Dataset: "rankings", Format: "csv", Board: "daily"})
	apiErr, ok := AsAPIError(err)
	if !ok {
		t.Fatalf("err = %v, want *APIError", err)
	}
	if apiErr.Code != CodeInsufficientScope || apiErr.RequiredScope != "rank:read" {
		t.Errorf("Code = %q, RequiredScope = %q", apiErr.Code, apiErr.RequiredScope)
	}
	if !IsForbidden(err) || IsPlanLimit(err) {
		t.Error("insufficient_scope must be IsForbidden and not IsPlanLimit")
	}
	assertCalls(t, f, 1)

	g := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusForbidden, `{"code":"module_not_entitled","message":"Needs Pro."}`)
	})
	c2, _ := newTestClient(t, g)
	_, err = c2.Live.Session(context.Background(), "s1")
	if apiErr, ok := AsAPIError(err); !ok || apiErr.RequiredScope != "" {
		t.Errorf("RequiredScope must be empty without the field: %#v", err)
	}
}

func TestPlaybackLimitExceeded(t *testing.T) {
	f := newFakeAPI(t, func(n int, w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Retry-After", "17")
		writeJSON(w, http.StatusTooManyRequests, `{"code":"live_playback_limit_exceeded","message":"Your plan allows 2 new LIVE video lookups per minute.","retryable":true}`)
	})
	c, _ := newTestClient(t, f, WithMaxRetries(0))
	_, err := c.Live.Playback(context.Background(), "linh.live", nil)
	apiErr, ok := AsAPIError(err)
	if !ok || !IsRateLimited(err) {
		t.Fatalf("err = %v, want a 429 *APIError", err)
	}
	if apiErr.Code != CodePlaybackLimitExceeded || apiErr.RetryAfter.Seconds() != 17 {
		t.Errorf("Code = %q, RetryAfter = %s", apiErr.Code, apiErr.RetryAfter)
	}
	assertCalls(t, f, 1)
}
