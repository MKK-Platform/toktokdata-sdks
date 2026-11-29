"""v0.2.0 routes beyond the route table: argument handling, defaults and plan-limit data."""

from __future__ import annotations

from typing import Any

import pytest

from conftest import FakeTransport
from toktokdata import AlertRuleInput, Teaser, TokTokData


def test_range_params_are_omitted_when_unset(client: TokTokData, transport: FakeTransport) -> None:
    for call in (
        lambda: client.live.creator("linh.live"),
        lambda: client.live.battles("linh.live"),
        lambda: client.live.rivals("linh.live"),
        lambda: client.live.gifter_gifts("linh.live", "6987"),
        lambda: client.live.gift_senders("linh.live", "5655"),
        lambda: client.live.board(),
        lambda: client.agencies.stats(),
        lambda: client.gifters.get("6987"),
        lambda: client.trends.get("sound", "7300"),
    ):
        transport.add(200, {"data": {}, "provenance": {}})
        call()
        assert transport.last.raw_query == "", transport.last.url


def test_from_is_sent_as_from(client: TokTokData, transport: FakeTransport) -> None:
    transport.add(200, {"data": {}, "provenance": {}})
    client.live.creator("linh.live", from_="2026-11-01T00:00:00Z", to="2026-11-01T06:00:00Z")
    assert transport.last.query == {"from": "2026-11-01T00:00:00Z", "to": "2026-11-01T06:00:00Z"}
    assert "from_" not in transport.last.raw_query


def test_trend_id_only_strips_hash_for_hashtags(
    client: TokTokData, transport: FakeTransport
) -> None:
    transport.add(200, {"data": {}, "provenance": {}})
    client.trends.get("hashtag", " #fyp ")
    assert transport.last.path == "/v1/trends/hashtag/fyp"
    transport.add(200, {"data": {}, "provenance": {}})
    client.trends.get("sound", "7300 1")
    assert transport.last.raw_query == ""
    assert transport.last.url.endswith("/v1/trends/sound/7300%201")


@pytest.mark.parametrize(
    "call",
    [
        lambda c: c.trends.get("hashtag", "#"),
        lambda c: c.trends.get("sound", ""),
        lambda c: c.gifters.get("@"),
        lambda c: c.live.creator(""),
        lambda c: c.live.battle("linh.live", ""),
        lambda c: c.live.battle("", "77"),
        lambda c: c.live.gifter_gifts("linh.live", ""),
        lambda c: c.live.gift_senders("linh.live", ""),
    ],
)
def test_empty_path_params_are_rejected(
    client: TokTokData, transport: FakeTransport, call: Any
) -> None:
    with pytest.raises(ValueError):
        call(client)
    assert transport.calls == []


def test_teaser_block_is_returned_as_data(client: TokTokData, transport: FakeTransport) -> None:
    body = {
        "data": {
            "items": [{"gifterId": "1", "count": 2, "diamonds": 20}],
            "nextCursor": None,
            "total": 12,
            "teaser": {"rows": 5, "total": 12, "requiredTier": "pro"},
        },
        "provenance": {"coverageStatus": "partial"},
    }
    transport.add(200, body)
    page = client.live.gift_senders("linh.live", "5655")
    assert page == body
    teaser: Teaser | None = page["data"]["teaser"]
    assert teaser is not None
    assert teaser["requiredTier"] == "pro"
    assert teaser["rows"] < teaser["total"]


def test_new_alert_event_types_are_sent(client: TokTokData, transport: FakeTransport) -> None:
    rule: AlertRuleInput = {
        "name": "Spikes and trends",
        "scope": "any",
        "region": "VN",
        "eventTypes": ["diamond_spike", "trend_new"],
        "minDiamondCount": 2000,
    }
    transport.add(201, {"rule": {"id": "r-1"}, "webhookSecrets": []})
    client.alerts.create_rule(rule)
    assert transport.last.json["eventTypes"] == ["diamond_spike", "trend_new"]
