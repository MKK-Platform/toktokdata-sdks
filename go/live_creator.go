package toktokdata

import (
	"context"
	"net/url"
)

// The LIVE routes of one creator: the live board, a creator's LIVE page, PK
// battles and rivals, and the gift breakdowns. They live under /v1/live and
// /v1/creators/{uid} and belong to LiveService.

// setScope adds the scope, from and to parameters shared by a creator's LIVE
// routes.
func setScope(q url.Values, scope, from, to string) {
	setString(q, "scope", scope)
	setString(q, "from", from)
	setString(q, "to", to)
}

// LiveBoardParams are the optional parameters of LiveService.Board. Zero
// values are omitted.
type LiveBoardParams struct {
	// Scope is the time range of the totals: "today" (API default, from
	// midnight in the workspace time zone), "7d" or "30d".
	Scope string

	// RosterStatus keeps the creators with this roster status: "active",
	// "paused", "left" or "none" (not on the roster).
	RosterStatus string

	// Group keeps the creators of this roster group id ("none": ungrouped).
	Group string
}

// Board returns the live board of the workspace's watchlist, LIVE creators
// first: the running session, diamonds per hour against the creator's
// typical rate (spiking), totals over the scope, presence on the last 7 days,
// top gifters, roster columns and fleet KPIs (GET /v1/live/board).
func (s *LiveService) Board(ctx context.Context, params *LiveBoardParams) (*Response, error) {
	q := url.Values{}
	if params != nil {
		setString(q, "scope", params.Scope)
		setString(q, "rosterStatus", params.RosterStatus)
		setString(q, "group", params.Group)
	}
	return s.c.get(ctx, "/v1/live/board", q)
}

// LiveCreatorParams are the optional parameters of LiveService.Creator. Zero
// values are omitted.
type LiveCreatorParams struct {
	// Scope is the time range: "live" (API default: the running session,
	// else the last one), "1h", "today", "7d", "30d" or "all".
	Scope string

	// From is the start of a custom range (ISO 8601); it needs To.
	From string

	// To is the end of a custom range (ISO 8601); it needs From.
	To string
}

// Creator returns the LIVE page of a creator the workspace follows: profile
// and LIVE status, KPIs, diamonds over time, top gifters and gifts, and a
// 14-day schedule (GET /v1/creators/{uid}/live). A creator the workspace
// does not follow answers 404.
func (s *LiveService) Creator(ctx context.Context, uid string, params *LiveCreatorParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setScope(q, params.Scope, params.From, params.To)
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/live", q)
}

// LiveBattlesParams are the optional parameters of LiveService.Battles. Zero
// values are omitted.
type LiveBattlesParams struct {
	// Scope is the time range: "live" (API default), "1h", "today", "7d",
	// "30d" or "all".
	Scope string

	// From is the start of a custom range (ISO 8601); it needs To.
	From string

	// To is the end of a custom range (ISO 8601); it needs From.
	To string
}

// Battles lists the PK battles of a creator the workspace follows that
// overlap the scope, newest first, with the running battle (current) and
// the creator's record (GET /v1/creators/{uid}/battles).
func (s *LiveService) Battles(ctx context.Context, uid string, params *LiveBattlesParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setScope(q, params.Scope, params.From, params.To)
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/battles", q)
}

// Battle returns one PK battle of a creator: the team scores over time, the
// lead changes and the top contributors per team
// (GET /v1/creators/{uid}/battles/{battle_id}). A battle the creator was not
// in answers 404.
func (s *LiveService) Battle(ctx context.Context, uid, battleID string) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	if err := required("battleID", battleID); err != nil {
		return nil, err
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/battles/"+segment(battleID), nil)
}

// LiveRivalsParams are the optional parameters of LiveService.Rivals. Zero
// values are omitted.
type LiveRivalsParams struct {
	// Scope is the time range: "30d" (API default), "live", "1h", "today",
	// "7d" or "all".
	Scope string

	// From is the start of a custom range (ISO 8601); it needs To.
	From string

	// To is the end of a custom range (ISO 8601); it needs From.
	To string
}

// Rivals lists the opponents a creator met in PK battles over the scope,
// most battles first, with the wins, losses and draws against each
// (GET /v1/creators/{uid}/rivals).
func (s *LiveService) Rivals(ctx context.Context, uid string, params *LiveRivalsParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setScope(q, params.Scope, params.From, params.To)
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/rivals", q)
}

// LiveGifterGiftsParams are the optional parameters of
// LiveService.GifterGifts. Zero values are omitted.
type LiveGifterGiftsParams struct {
	// Scope is the time range: "live" (API default), "1h", "today", "7d",
	// "30d" or "all".
	Scope string

	// From is the start of a custom range (ISO 8601); it needs To.
	From string

	// To is the end of a custom range (ISO 8601); it needs From.
	To string

	// Cursor is the nextCursor of the previous page.
	Cursor string

	// Limit is the number of rows per page, 1-100 (API default 50).
	Limit int
}

// GifterGifts lists every gift a gifter sent in a creator's LIVE over the
// scope, most diamonds first
// (GET /v1/creators/{uid}/gifters/{gifter_id}/gifts, cursor-paged).
// gifterID is the gifter's TikTok user id. Below the Pro plan only the first
// rows come back, with a teaser block (see Teaser).
func (s *LiveService) GifterGifts(ctx context.Context, uid, gifterID string, params *LiveGifterGiftsParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	if err := required("gifterID", gifterID); err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setScope(q, params.Scope, params.From, params.To)
		setString(q, "cursor", params.Cursor)
		setInt(q, "limit", params.Limit)
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/gifters/"+segment(gifterID)+"/gifts", q)
}

// GifterGiftsIter iterates over the pages of GifterGifts, starting at
// params.Cursor.
func (s *LiveService) GifterGiftsIter(ctx context.Context, uid, gifterID string, params *LiveGifterGiftsParams) *PageIterator {
	var p LiveGifterGiftsParams
	if params != nil {
		p = *params
	}
	return newPageIterator(ctx, p.Cursor, func(ctx context.Context, cursor string) (*Response, error) {
		p.Cursor = cursor
		return s.GifterGifts(ctx, uid, gifterID, &p)
	})
}

// LiveGiftSendersParams are the optional parameters of
// LiveService.GiftSenders. Zero values are omitted.
type LiveGiftSendersParams struct {
	// Scope is the time range: "live" (API default), "1h", "today", "7d",
	// "30d" or "all".
	Scope string

	// From is the start of a custom range (ISO 8601); it needs To.
	From string

	// To is the end of a custom range (ISO 8601); it needs From.
	To string

	// Cursor is the nextCursor of the previous page.
	Cursor string

	// Limit is the number of rows per page, 1-100 (API default 50).
	Limit int
}

// GiftSenders lists every gifter who sent a gift in a creator's LIVE over
// the scope, most diamonds first
// (GET /v1/creators/{uid}/gifts/{gift_id}/senders, cursor-paged). giftID is
// the TikTok gift id. Below the Pro plan only the first rows come back, with
// a teaser block (see Teaser).
func (s *LiveService) GiftSenders(ctx context.Context, uid, giftID string, params *LiveGiftSendersParams) (*Response, error) {
	id, err := creatorSegment(uid)
	if err != nil {
		return nil, err
	}
	if err := required("giftID", giftID); err != nil {
		return nil, err
	}
	q := url.Values{}
	if params != nil {
		setScope(q, params.Scope, params.From, params.To)
		setString(q, "cursor", params.Cursor)
		setInt(q, "limit", params.Limit)
	}
	return s.c.get(ctx, "/v1/creators/"+id+"/gifts/"+segment(giftID)+"/senders", q)
}

// GiftSendersIter iterates over the pages of GiftSenders, starting at
// params.Cursor.
func (s *LiveService) GiftSendersIter(ctx context.Context, uid, giftID string, params *LiveGiftSendersParams) *PageIterator {
	var p LiveGiftSendersParams
	if params != nil {
		p = *params
	}
	return newPageIterator(ctx, p.Cursor, func(ctx context.Context, cursor string) (*Response, error) {
		p.Cursor = cursor
		return s.GiftSenders(ctx, uid, giftID, &p)
	})
}
