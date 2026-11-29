from __future__ import annotations

from .._types import JSONDict, TrendType
from ._base import Resource, seg


class Trends(Resource):
    """Trending hashtags and sounds (``/v1/trends``)."""

    def list(self, *, region: str | None = None, type: TrendType | None = None) -> JSONDict:
        """``GET /v1/trends``."""
        return self._client._get("/v1/trends", {"region": region, "type": type})

    def get(self, trend_type: TrendType, trend_id: str, *, region: str | None = None) -> JSONDict:
        """One trend with its 90-day history and sample videos:
        ``GET /v1/trends/{trend_type}/{trend_id}``.

        ``trend_id`` is the hashtag name (a leading ``#`` is stripped) or the sound id.
        ``region`` defaults to ``US`` on the API side.
        """
        trend_id_text = str(trend_id).strip() if trend_id is not None else ""
        if trend_type == "hashtag":
            trend_id_text = trend_id_text.lstrip("#")
        return self._client._get(
            f"/v1/trends/{seg(trend_type, 'trend_type')}/{seg(trend_id_text, 'trend_id')}",
            {"region": region},
        )
