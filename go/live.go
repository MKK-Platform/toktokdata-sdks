package toktokdata

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"strings"
)

// LiveService wraps the /v1/live endpoints: recorded LIVE sessions, a
// creator's LIVE performance, playback, recent chat and refreshes, the live
// board of the watchlist; and the LIVE routes of a creator under
// /v1/creators/{uid}: the LIVE page, PK battles and rivals, and gift
// breakdowns (see live_creator.go).
type LiveService struct {
	c *Client
}

// LiveSessionsParams are the optional parameters of LiveService.Sessions.
// Zero values are omitted.
type LiveSessionsParams struct {
	// CreatorUniqueID keeps one creator (handle; a leading @ is dropped).
	CreatorUniqueID string

	// Scope is the time range: "1h", "today" (from midnight in the workspace
	// time zone), "7d", "30d", "all", or "range" with From and To. Empty:
	// the whole history window.
	Scope string

	// From is the range start: a local day YYYY-MM-DD of the workspace time
	// zone (included) or an ISO 8601 instant. It needs To.
	From string

	// To is the range end: a local day YYYY-MM-DD (included) or an ISO 8601
	// instant (excluded), at most 400 days after From. It needs From.
	To string

	// Q keeps creators whose handle contains it (with or without @).
	Q string

	// Status is "live" (still running) or "ended" (recorded and finished).
	Status string

	// MinDuration keeps sessions of at least this many seconds.
	MinDuration int

	// MinDiamonds keeps sessions with at least this many diamonds.
	MinDiamonds int

	// Order is the sort direction: "desc" (API default) or "asc".
	Order string

	// Sort is the sort key: "started" (API default), "duration", "diamonds",
	// "peak" or "gifts". Sort and Order hold across pages.
	Sort string

	// Cursor is the nextCursor of the previous page.
	Cursor string

	// Limit is the number of sessions per page, 1-100 (API default 50).
	Limit int
}

// liveHistoryQuery builds the filters shared by Sessions and Creators.
func liveHistoryQuery(creator, scope, from, to, search, status string, minDuration, minDiamonds int, sort, order string) url.Values {
	q := url.Values{}
	setString(q, "creatorUniqueId", trimHandle(creator))
	setString(q, "scope", scope)
	setString(q, "from", from)
	setString(q, "to", to)
	setString(q, "q", search)
	setString(q, "status", status)
	setInt(q, "minDuration", minDuration)
	setInt(q, "minDiamonds", minDiamonds)
	setString(q, "sort", sort)
	setString(q, "order", order)
	return q
}

// Sessions lists recorded LIVE sessions (GET /v1/live/sessions, cursor-paged).
// Newest first by default, running sessions first on the first page; a
// session counts in the range it started in.
func (s *LiveService) Sessions(ctx context.Context, params *LiveSessionsParams) (*Response, error) {
	q := url.Values{}
	if p := params; p != nil {
		q = liveHistoryQuery(p.CreatorUniqueID, p.Scope, p.From, p.To, p.Q, p.Status, p.MinDuration, p.MinDiamonds, p.Sort, p.Order)
		setString(q, "cursor", p.Cursor)
		setInt(q, "limit", p.Limit)
	}
	return s.c.get(ctx, "/v1/live/sessions", q)
}

// LiveCreatorsParams are the optional parameters of LiveService.Creators,
// the same filters as LiveSessionsParams. Zero values are omitted.
type LiveCreatorsParams struct {
	// CreatorUniqueID keeps one creator (handle; a leading @ is dropped).
	CreatorUniqueID string

	// Scope is the time range: "1h", "today" (from midnight in the workspace
	// time zone), "7d", "30d", "all", or "range" with From and To. Empty:
	// the whole history window.
	Scope string

	// From is the range start: a local day YYYY-MM-DD of the workspace time
	// zone (included) or an ISO 8601 instant. It needs To.
	From string

	// To is the range end: a local day YYYY-MM-DD (included) or an ISO 8601
	// instant (excluded), at most 400 days after From. It needs From.
	To string

	// Q keeps creators whose handle contains it (with or without @).
	Q string

	// Status is "live" (still running) or "ended" (recorded and finished).
	Status string

	// MinDuration keeps sessions of at least this many seconds.
	MinDuration int

	// MinDiamonds keeps sessions with at least this many diamonds.
	MinDiamonds int

	// Order is the sort direction: "desc" (API default) or "asc".
	Order string

	// Sort is the sort key: "diamonds" (API default), "duration",
	// "sessions", "peak", "gifts" or "started" (the last session).
	Sort string
}

// Creators summarizes the LIVE history by creator (GET /v1/live/creators, not
// paged): one row per creator on the workspace's watchlist (a manager: their
// assigned hosts), LIVE now or not, and over the scope the sessions, LIVE
// seconds, diamonds, gifts, peak viewers, the last session and one cell per
// local day (days; null = not observed). Status keeps creators LIVE now
// ("live") or not ("ended"); with MinDuration or MinDiamonds only the
// sessions that pass count.
func (s *LiveService) Creators(ctx context.Context, params *LiveCreatorsParams) (*Response, error) {
	q := url.Values{}
	if p := params; p != nil {
		q = liveHistoryQuery(p.CreatorUniqueID, p.Scope, p.From, p.To, p.Q, p.Status, p.MinDuration, p.MinDiamonds, p.Sort, p.Order)
	}
	return s.c.get(ctx, "/v1/live/creators", q)
}

// SessionsIter iterates over the pages of Sessions, starting at
// params.Cursor.
func (s *LiveService) SessionsIter(ctx context.Context, params *LiveSessionsParams) *PageIterator {
	var p LiveSessionsParams
	if params != nil {
		p = *params
	}
	return newPageIterator(ctx, p.Cursor, func(ctx context.Context, cursor string) (*Response, error) {
		p.Cursor = cursor
		return s.Sessions(ctx, &p)
	})
}

// Session returns one LIVE session (GET /v1/live/sessions/{session_id}).
func (s *LiveService) Session(ctx context.Context, sessionID string) (*Response, error) {
	if err := required("sessionID", sessionID); err != nil {
		return nil, err
	}
	return s.c.get(ctx, "/v1/live/sessions/"+segment(sessionID), nil)
}

// Timeline returns a LIVE session minute by minute
// (GET /v1/live/sessions/{session_id}/timeline).
func (s *LiveService) Timeline(ctx context.Context, sessionID string) (*Response, error) {
	if err := required("sessionID", sessionID); err != nil {
		return nil, err
	}
	return s.c.get(ctx, "/v1/live/sessions/"+segment(sessionID)+"/timeline", nil)
}

// Compare compares 2 to 4 LIVE sessions (GET /v1/live/sessions/compare). The
// ids are sent comma-joined; another count fails before any request.
func (s *LiveService) Compare(ctx context.Context, ids []string) (*Response, error) {
	if len(ids) < 2 || len(ids) > 4 {
		return nil, fmt.Errorf("toktokdata: Compare needs 2 to 4 session ids, got %d", len(ids))
	}
	for _, id := range ids {
		if err := required("session id", id); err != nil {
			return nil, err
		}
	}
	q := url.Values{}
	q.Set("ids", strings.Join(ids, ","))
	return s.c.get(ctx, "/v1/live/sessions/compare", q)
}

// LivePerformanceParams are the optional parameters of
// LiveService.Performance. Zero values are omitted.
type LivePerformanceParams struct {
	// Cursor is the nextCursor of the previous page.
	Cursor string

	// Limit is the number of rows per page, 1-100 (API default 50).
	Limit int
}

// Performance returns a creator's LIVE performance
// (GET /v1/live/creators/{uid}/performance, cursor-paged).
func (s *LiveService) Performance(ctx context.Context, uid string, params *LivePerformanceParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setString(q, "cursor", params.Cursor)
		setInt(q, "limit", params.Limit)
	}
	return s.c.get(ctx, "/v1/live/creators/"+id+"/performance", q)
}

// PerformanceIter iterates over the pages of Performance, starting at
// params.Cursor.
func (s *LiveService) PerformanceIter(ctx context.Context, uid string, params *LivePerformanceParams) *PageIterator {
	var p LivePerformanceParams
	if params != nil {
		p = *params
	}
	return newPageIterator(ctx, p.Cursor, func(ctx context.Context, cursor string) (*Response, error) {
		p.Cursor = cursor
		return s.Performance(ctx, uid, &p)
	})
}

// Refresh queues a refresh request for a creator
// (POST /v1/live/creators/{uid}/refresh). The API answers 202 (queued) and
// the body is returned as is. Free (no credits), limited to 10 requests a
// minute per user (429 with Retry-After beyond that); the job fetches
// nothing from TikTok yet, so it changes no data. A POST is never retried
// after it reached the server, except on 429.
func (s *LiveService) Refresh(ctx context.Context, uid string) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	return s.c.do(ctx, http.MethodPost, "/v1/live/creators/"+id+"/refresh", nil, nil)
}

// LivePlaybackParams are the optional parameters of LiveService.Playback.
type LivePlaybackParams struct {
	// Wait controls the 202 handling. Nil or true waits while the source is
	// resolved; false returns the 202 body at once.
	Wait *bool
}

// Playback returns the signed, expiring HLS/FLV URL of a creator's current
// LIVE room, played straight from TikTok's CDN
// (GET /v1/live/creators/{uid}/playback, 202 aware; needs live:stream).
//
// A lookup that makes TikTok resolve the room costs live-playback (1,250
// credits), whatever it finds; an answer from a recent lookup of the same
// room (cached: true, the poll after a 202) is a cached read. A workspace
// starts at most 2 / 5 / 10 / 20 new lookups a minute (Free / Starter / Pro /
// Agency), then 429 "live_playback_limit_exceeded" with Retry-After. Call
// Creator first to know whether the creator is live.
func (s *LiveService) Playback(ctx context.Context, uid string, params *LivePlaybackParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	var wait *bool
	if params != nil {
		wait = params.Wait
	}
	return s.c.getPending(ctx, "/v1/live/creators/"+id+"/playback", nil, wait)
}

// LiveCommentsParams are the optional parameters of LiveService.Comments.
// Zero values are omitted.
type LiveCommentsParams struct {
	// After is the cursor of the previous answer: only newer comments.
	After string
}

// Comments returns a creator's recent LIVE chat
// (GET /v1/live/creators/{uid}/comments).
func (s *LiveService) Comments(ctx context.Context, uid string, params *LiveCommentsParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setString(q, "after", params.After)
	}
	return s.c.get(ctx, "/v1/live/creators/"+id+"/comments", q)
}
