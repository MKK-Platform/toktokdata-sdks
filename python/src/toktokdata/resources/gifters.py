from __future__ import annotations

from .._types import GifterSegment, GifterWindow, JSONDict
from ._base import Resource, seg


class Gifters(Resource):
    """Top gifters across recorded rooms (``/v1/gifters``)."""

    def list(
        self,
        *,
        window: GifterWindow | None = None,
        segment: GifterSegment | None = None,
        region: str | None = None,
        limit: int | None = None,
    ) -> JSONDict:
        """``GET /v1/gifters``."""
        return self._client._get(
            "/v1/gifters",
            {"window": window, "segment": segment, "region": region, "limit": limit},
        )

    def get(self, gifter_user_id: str, *, window: GifterWindow | None = None) -> JSONDict:
        """One gifter in depth: ``GET /v1/gifters/{gifter_user_id}``.

        ``gifter_user_id`` is the TikTok user id or handle (a leading ``@`` is stripped).
        """
        return self._client._get(
            f"/v1/gifters/{seg(gifter_user_id, 'gifter_user_id', strip_at=True)}",
            {"window": window},
        )
