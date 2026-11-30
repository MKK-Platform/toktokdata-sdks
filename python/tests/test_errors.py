from __future__ import annotations

import pytest

from conftest import FakeClock, FakeTransport, make_client
from toktokdata import TokTokDataError


def _raise(transport: FakeTransport, clock: FakeClock) -> TokTokDataError:
    client = make_client(transport, clock, max_retries=0)
    with pytest.raises(TokTokDataError) as info:
        client.rankings.official("daily")
    return info.value


def test_envelope_is_mapped(transport: FakeTransport, clock: FakeClock) -> None:
    envelope = {
        "code": "credit_cap_exceeded",
        "message": "The credit wallet cannot cover this call.",
        "requestId": "req-123",
        "retryable": False,
        "resetAt": "2026-12-01T00:00:00Z",
    }
    transport.add(402, envelope)
    err = _raise(transport, clock)
    assert err.status == 402
    assert err.code == "credit_cap_exceeded"
    assert err.message == "The credit wallet cannot cover this call."
    assert err.request_id == "req-123"
    assert err.retryable is False
    assert err.retry_after is None
    assert err.details == envelope
    assert err.details["resetAt"] == "2026-12-01T00:00:00Z"
    assert err.is_payment_required
    assert not err.is_rate_limited
    assert "402 credit_cap_exceeded" in str(err)
    assert "req-123" in str(err)


HELPERS = (
    "is_rate_limited",
    "is_payment_required",
    "is_forbidden",
    "is_plan_limit",
    "is_unauthorized",
    "is_not_found",
)


@pytest.mark.parametrize(
    ("status", "code", "expected"),
    [
        (401, "invalid_api_key", {"is_unauthorized"}),
        (401, "account_suspended", {"is_unauthorized"}),
        (401, "account_deleted", {"is_unauthorized"}),
        (403, "insufficient_scope", {"is_forbidden"}),
        (403, "module_not_entitled", {"is_forbidden", "is_plan_limit"}),
        (403, "history_window_exceeded", {"is_forbidden", "is_plan_limit"}),
        (404, "not_found", {"is_not_found"}),
        (429, "daily_quota_exceeded", {"is_rate_limited"}),
        (402, "credit_cap_exceeded", {"is_payment_required"}),
        # A plan-limit code on another status is not a plan limit.
        (400, "history_window_exceeded", set()),
    ],
)
def test_helpers(
    transport: FakeTransport, clock: FakeClock, status: int, code: str, expected: set[str]
) -> None:
    transport.add(status, {"code": code, "message": "nope", "retryable": False})
    err = _raise(transport, clock)
    assert err.code == code
    for name in HELPERS:
        assert getattr(err, name) is (name in expected), name


def test_history_window_exceeded_details(transport: FakeTransport, clock: FakeClock) -> None:
    envelope = {
        "code": "history_window_exceeded",
        "message": "This session started before your plan's 7-day history window.",
        "requestId": "req-9",
        "retryable": False,
        "historyWindowDays": 7,
        "requiredTier": "starter",
    }
    transport.add(403, envelope)
    client = make_client(transport, clock)  # default retries: a 403 is still sent once
    with pytest.raises(TokTokDataError) as info:
        client.live.session("s-old")
    err = info.value
    assert err.is_plan_limit
    assert err.is_forbidden
    assert not err.retryable
    assert err.details["historyWindowDays"] == 7
    assert err.details["requiredTier"] == "starter"
    assert len(transport.calls) == 1


def test_insufficient_scope_names_the_required_scope(
    transport: FakeTransport, clock: FakeClock
) -> None:
    transport.add(
        403,
        {
            "code": "insufficient_scope",
            "message": "This API key does not have the required scope `rank:read`.",
            "retryable": False,
            "requiredScope": "rank:read",
        },
    )
    client = make_client(transport, clock)
    with pytest.raises(TokTokDataError) as info:
        client.exports.create(dataset="rankings", format="csv", board="daily")
    err = info.value
    assert err.is_forbidden
    assert not err.is_plan_limit
    assert err.required_scope == "rank:read"
    assert err.details["requiredScope"] == "rank:read"
    assert len(transport.calls) == 1


def test_required_scope_is_none_without_the_field(
    transport: FakeTransport, clock: FakeClock
) -> None:
    transport.add(403, {"code": "module_not_entitled", "message": "Needs Pro."})
    with pytest.raises(TokTokDataError) as info:
        make_client(transport, clock).live.session("s-1")
    assert info.value.required_scope is None


def test_live_playback_limit_is_rate_limited(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(
        429,
        {
            "code": "live_playback_limit_exceeded",
            "message": "Your plan allows 2 new LIVE video lookups per minute.",
            "retryable": True,
        },
        headers={"Retry-After": "17"},
    )
    with pytest.raises(TokTokDataError) as info:
        make_client(transport, clock, max_retries=0).live.playback("linh.live")
    err = info.value
    assert err.is_rate_limited
    assert err.code == "live_playback_limit_exceeded"
    assert err.retry_after == 17
    assert len(transport.calls) == 1


def test_plan_limit_without_envelope_is_not_a_plan_limit(
    transport: FakeTransport, clock: FakeClock
) -> None:
    transport.add(403, raw=b"Forbidden")
    err = _raise(transport, clock)
    assert err.is_forbidden
    assert not err.is_plan_limit


def test_non_json_error_body(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(502, raw=b"<html><body>Bad Gateway</body></html>")
    err = _raise(transport, clock)
    assert err.status == 502
    assert err.code == "http_error"
    assert "Bad Gateway" in err.message
    assert err.retryable is True
    assert err.details == {"body": "<html><body>Bad Gateway</body></html>"}


def test_empty_error_body(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(404, raw=b"", headers={"X-Request-Id": "hdr-1"})
    err = _raise(transport, clock)
    assert err.code == "http_error"
    assert err.message == "HTTP 404"
    assert err.request_id == "hdr-1"
    assert err.is_not_found
    assert err.retryable is False


def test_json_without_envelope(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(400, {"detail": "bad"})
    err = _raise(transport, clock)
    assert err.code == "http_error"
    assert err.details == {"detail": "bad"}


def test_retry_after_header_is_exposed(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(
        429,
        {"code": "rate_limit_exceeded", "message": "slow down", "retryable": True},
        headers={"Retry-After": "7"},
    )
    err = _raise(transport, clock)
    assert err.retry_after == 7.0
    assert err.is_rate_limited


def test_redirect_is_an_error(transport: FakeTransport, clock: FakeClock) -> None:
    transport.add(302, raw=b"", headers={"Location": "https://elsewhere.test/"})
    err = _raise(transport, clock)
    assert err.status == 302
    assert err.code == "http_error"
