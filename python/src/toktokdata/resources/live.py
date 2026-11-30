from __future__ import annotations

import datetime as _dt
from collections.abc import Iterator, Sequence
from typing import Any

from .._types import (
    BoardScope,
    JSONDict,
    LiveCreatorsSort,
    LiveHistoryScope,
    LiveScope,
    LiveSessionsSort,
    LiveSessionStatus,
    RosterStatus,
    SortOrder,
)
from ._base import Resource, seg

TimeBound = str | _dt.datetime
"""An ISO 8601 string or a ``datetime`` (sent as ``isoformat()``)."""

DayOrInstant = str | _dt.date
"""A local day (``YYYY-MM-DD`` string or ``date``) of the workspace time zone, or an ISO 8601
instant (string or ``datetime``); sent as ``isoformat()``."""


def _uid(uid: str) -> str:
    return seg(uid, "uid", strip_at=True)


def _range(
    scope: LiveScope | None, from_: TimeBound | None, to: TimeBound | None
) -> dict[str, Any]:
    # ``from`` is a Python keyword, so the argument is ``from_``; the API name is ``from``.
    return {"scope": scope, "from": from_, "to": to}


def _history(
    creator_unique_id: str | None,
    scope: LiveHistoryScope | None,
    from_: DayOrInstant | None,
    to: DayOrInstant | None,
    q: str | None,
    status: LiveSessionStatus | None,
    min_duration: int | None,
    min_diamonds: int | None,
    sort: str | None,
    order: SortOrder | None,
) -> dict[str, Any]:
    return {
        "creatorUniqueId": creator_unique_id,
        "scope": scope,
        "from": from_,
        "to": to,
        "q": q,
        "status": status,
        "minDuration": min_duration,
        "minDiamonds": min_diamonds,
        "sort": sort,
        "order": order,
    }


class Live(Resource):
    """LIVE sessions, performance, playback and chat (``/v1/live``), the watchlist's live
    board and a followed creator's LIVE page, PK battles, rivals and gift breakdowns.

    Methods with a time range take ``scope`` (``live``, ``1h``, ``today``, ``7d``, ``30d``,
    ``all``) or a custom range ``from_`` + ``to`` (ISO 8601 strings or datetimes; both are
    needed). ``from_`` is sent as the query parameter ``from``.

    The LIVE history lists (:meth:`sessions`, :meth:`creators`) take ``scope`` (``1h``,
    ``today``, ``7d``, ``30d``, ``all``, or ``range`` with ``from_`` + ``to``: local days
    ``YYYY-MM-DD`` of the workspace time zone, both included, or ISO 8601 instants, ``to``
    excluded), ``q`` (part of a handle), ``status`` (``live``/``ended``),
    ``min_duration`` (seconds), ``min_diamonds``, ``sort`` and ``order`` (``desc``/``asc``).
    """

    def sessions(
        self,
        *,
        creator_unique_id: str | None = None,
        scope: LiveHistoryScope | None = None,
        from_: DayOrInstant | None = None,
        to: DayOrInstant | None = None,
        q: str | None = None,
        status: LiveSessionStatus | None = None,
        min_duration: int | None = None,
        min_diamonds: int | None = None,
        sort: LiveSessionsSort | None = None,
        order: SortOrder | None = None,
        cursor: str | None = None,
        limit: int | None = None,
    ) -> JSONDict:
        """Recorded LIVE sessions of followed rooms: ``GET /v1/live/sessions`` (paged).

        Newest first by default, running sessions first on the first page; ``sort``
        (``started``, ``duration``, ``diamonds``, ``peak``, ``gifts``) and ``order`` hold
        across pages. A session counts in the range it started in.
        """
        filters = _history(
            creator_unique_id,
            scope,
            from_,
            to,
            q,
            status,
            min_duration,
            min_diamonds,
            sort,
            order,
        )
        return self._client._get("/v1/live/sessions", {**filters, "cursor": cursor, "limit": limit})

    def iter_sessions(
        self,
        *,
        creator_unique_id: str | None = None,
        scope: LiveHistoryScope | None = None,
        from_: DayOrInstant | None = None,
        to: DayOrInstant | None = None,
        q: str | None = None,
        status: LiveSessionStatus | None = None,
        min_duration: int | None = None,
        min_diamonds: int | None = None,
        sort: LiveSessionsSort | None = None,
        order: SortOrder | None = None,
        limit: int | None = None,
        cursor: str | None = None,
    ) -> Iterator[JSONDict]:
        """Yield every page of :meth:`sessions` with the same filters, following
        ``data.nextCursor``."""
        return self._client._paginate(
            lambda c: self.sessions(
                creator_unique_id=creator_unique_id,
                scope=scope,
                from_=from_,
                to=to,
                q=q,
                status=status,
                min_duration=min_duration,
                min_diamonds=min_diamonds,
                sort=sort,
                order=order,
                cursor=c,
                limit=limit,
            ),
            cursor,
        )

    def creators(
        self,
        *,
        creator_unique_id: str | None = None,
        scope: LiveHistoryScope | None = None,
        from_: DayOrInstant | None = None,
        to: DayOrInstant | None = None,
        q: str | None = None,
        status: LiveSessionStatus | None = None,
        min_duration: int | None = None,
        min_diamonds: int | None = None,
        sort: LiveCreatorsSort | None = None,
        order: SortOrder | None = None,
    ) -> JSONDict:
        """LIVE history by creator: ``GET /v1/live/creators`` (not paged).

        One row per creator on the workspace's watchlist (a manager: their assigned hosts):
        LIVE now or not, and over the scope the sessions, LIVE seconds, diamonds, gifts, peak
        viewers, the last session and one cell per local day (``days``; ``None`` = not
        observed). ``status`` keeps creators LIVE now (``live``) or not (``ended``); with
        ``min_duration`` or ``min_diamonds`` only the sessions that pass count. ``sort``:
        ``diamonds`` (API default), ``duration``, ``sessions``, ``peak``, ``gifts`` or
        ``started`` (the last session).
        """
        filters = _history(
            creator_unique_id,
            scope,
            from_,
            to,
            q,
            status,
            min_duration,
            min_diamonds,
            sort,
            order,
        )
        return self._client._get("/v1/live/creators", filters)

    def session(self, session_id: str) -> JSONDict:
        """``GET /v1/live/sessions/{session_id}``."""
        return self._client._get(f"/v1/live/sessions/{seg(session_id, 'session_id')}")

    def timeline(self, session_id: str) -> JSONDict:
        """Minute-by-minute series of a session: ``GET /v1/live/sessions/{session_id}/timeline``."""
        return self._client._get(f"/v1/live/sessions/{seg(session_id, 'session_id')}/timeline")

    def compare(self, ids: Sequence[str] | str) -> JSONDict:
        """Two to four sessions side by side: ``GET /v1/live/sessions/compare``.

        ``ids`` is a list of session ids (sent comma-joined) or an already comma-joined string.
        """
        if isinstance(ids, str):
            joined = ids.strip()
        else:
            items = [str(i).strip() for i in ids]
            if not 2 <= len(items) <= 4 or not all(items):
                raise ValueError("compare() needs 2 to 4 non-empty session ids")
            joined = ",".join(items)
        if not joined:
            raise ValueError("ids is required")
        return self._client._get("/v1/live/sessions/compare", {"ids": joined})

    def performance(
        self, uid: str, *, cursor: str | None = None, limit: int | None = None
    ) -> JSONDict:
        """Per-session performance of a creator: ``GET /v1/live/creators/{uid}/performance``
        (paged)."""
        return self._client._get(
            f"/v1/live/creators/{_uid(uid)}/performance", {"cursor": cursor, "limit": limit}
        )

    def iter_performance(
        self, uid: str, *, limit: int | None = None, cursor: str | None = None
    ) -> Iterator[JSONDict]:
        """Yield every page of :meth:`performance`, following ``data.nextCursor``."""
        _uid(uid)
        return self._client._paginate(
            lambda c: self.performance(uid, cursor=c, limit=limit), cursor
        )

    def refresh(self, uid: str) -> JSONDict:
        """Queue a refresh request for the creator: ``POST /v1/live/creators/{uid}/refresh``.

        Returns the ``202`` body (``{"queued": true, "jobId": ...}``) as is. Free (no
        credits), limited to 10 requests a minute per user (429 with ``Retry-After`` beyond
        that). The job fetches nothing from TikTok yet, so it changes no data.
        """
        return self._client._post(f"/v1/live/creators/{_uid(uid)}/refresh")

    def playback(self, uid: str, *, wait: bool = True) -> JSONDict:
        """Signed, expiring HLS/FLV URL of the creator's current LIVE room, played straight
        from TikTok's CDN: ``GET /v1/live/creators/{uid}/playback`` (202 aware; needs the
        ``live:stream`` scope).

        A lookup that makes TikTok resolve the room costs ``live-playback`` (1,250 credits),
        whatever it finds; an answer from a recent lookup of the same room (``cached: true``,
        the poll after a 202) is a cached read. A workspace starts at most 2 / 5 / 10 / 20 new
        lookups a minute (Free / Starter / Pro / Agency), then 429
        ``live_playback_limit_exceeded`` with ``Retry-After``. Check :meth:`creator` first to
        know whether the creator is live.
        """
        return self._client._get_pending(f"/v1/live/creators/{_uid(uid)}/playback", wait=wait)

    def comments(self, uid: str, *, after: str | None = None) -> JSONDict:
        """Latest chat of the creator's LIVE room: ``GET /v1/live/creators/{uid}/comments``.

        Pass the previous answer's ``cursor`` as ``after`` to get only newer comments.
        """
        return self._client._get(f"/v1/live/creators/{_uid(uid)}/comments", {"after": after})

    def board(
        self,
        *,
        scope: BoardScope | None = None,
        roster_status: RosterStatus | None = None,
        group: str | None = None,
    ) -> JSONDict:
        """Every creator on the workspace's watchlist, LIVE ones first, with fleet KPIs:
        ``GET /v1/live/board``.

        ``group`` is a roster group id (``"none"``: ungrouped).
        """
        return self._client._get(
            "/v1/live/board", {"scope": scope, "rosterStatus": roster_status, "group": group}
        )

    def creator(
        self,
        uid: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
    ) -> JSONDict:
        """A followed creator's LIVE page (status, KPIs, series, top gifters and gifts,
        schedule): ``GET /v1/creators/{uid}/live``."""
        return self._client._get(f"/v1/creators/{_uid(uid)}/live", _range(scope, from_, to))

    def battles(
        self,
        uid: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
    ) -> JSONDict:
        """A followed creator's PK battles (``current``, ``battles``, ``record``):
        ``GET /v1/creators/{uid}/battles``."""
        return self._client._get(f"/v1/creators/{_uid(uid)}/battles", _range(scope, from_, to))

    def battle(self, uid: str, battle_id: str) -> JSONDict:
        """One PK battle with its score timeline, lead changes and donors:
        ``GET /v1/creators/{uid}/battles/{battle_id}``."""
        battle = seg(battle_id, "battle_id")
        return self._client._get(f"/v1/creators/{_uid(uid)}/battles/{battle}")

    def rivals(
        self,
        uid: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
    ) -> JSONDict:
        """The creator's PK opponents with wins, losses and points (API default scope
        ``30d``): ``GET /v1/creators/{uid}/rivals``."""
        return self._client._get(f"/v1/creators/{_uid(uid)}/rivals", _range(scope, from_, to))

    def gifter_gifts(
        self,
        uid: str,
        gifter_id: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
        cursor: str | None = None,
        limit: int | None = None,
    ) -> JSONDict:
        """Every gift one gifter sent in the creator's LIVE:
        ``GET /v1/creators/{uid}/gifters/{gifter_id}/gifts`` (paged; below Pro the first rows
        with a ``teaser`` block)."""
        return self._client._get(
            f"/v1/creators/{_uid(uid)}/gifters/{seg(gifter_id, 'gifter_id')}/gifts",
            {**_range(scope, from_, to), "cursor": cursor, "limit": limit},
        )

    def iter_gifter_gifts(
        self,
        uid: str,
        gifter_id: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
        limit: int | None = None,
        cursor: str | None = None,
    ) -> Iterator[JSONDict]:
        """Yield every page of :meth:`gifter_gifts`, following ``data.nextCursor``."""
        _uid(uid)
        seg(gifter_id, "gifter_id")
        return self._client._paginate(
            lambda c: self.gifter_gifts(
                uid, gifter_id, scope=scope, from_=from_, to=to, cursor=c, limit=limit
            ),
            cursor,
        )

    def gift_senders(
        self,
        uid: str,
        gift_id: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
        cursor: str | None = None,
        limit: int | None = None,
    ) -> JSONDict:
        """Every gifter who sent one gift in the creator's LIVE:
        ``GET /v1/creators/{uid}/gifts/{gift_id}/senders`` (paged; below Pro the first rows
        with a ``teaser`` block)."""
        return self._client._get(
            f"/v1/creators/{_uid(uid)}/gifts/{seg(gift_id, 'gift_id')}/senders",
            {**_range(scope, from_, to), "cursor": cursor, "limit": limit},
        )

    def iter_gift_senders(
        self,
        uid: str,
        gift_id: str,
        *,
        scope: LiveScope | None = None,
        from_: TimeBound | None = None,
        to: TimeBound | None = None,
        limit: int | None = None,
        cursor: str | None = None,
    ) -> Iterator[JSONDict]:
        """Yield every page of :meth:`gift_senders`, following ``data.nextCursor``."""
        _uid(uid)
        seg(gift_id, "gift_id")
        return self._client._paginate(
            lambda c: self.gift_senders(
                uid, gift_id, scope=scope, from_=from_, to=to, cursor=c, limit=limit
            ),
            cursor,
        )
