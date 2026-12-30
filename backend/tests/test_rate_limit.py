import pytest
from fastapi import HTTPException

from app.services.rate_limit import FailedAttempts


def make(limit=2, window=60):
    now = [0.0]
    return FailedAttempts(limit=limit, window_seconds=window, clock=lambda: now[0]), now


def test_blocks_after_the_limit_then_frees_after_the_window():
    lim, now = make()
    lim.failed("a")
    assert not lim.blocked("a")
    lim.failed("a")
    assert lim.blocked("a") and not lim.blocked("b")
    now[0] = 61
    assert not lim.blocked("a")


def test_retry_after_counts_down_from_the_oldest_counting_failure():
    lim, now = make()
    lim.failed("a")
    now[0] = 10
    lim.failed("a")
    now[0] = 20
    assert lim.retry_after("a") == 40
    assert lim.retry_after("other") == 0


def test_success_and_reset_forget_failures():
    lim, _ = make()
    lim.failed("a"), lim.failed("a")
    lim.succeeded("a")
    assert not lim.blocked("a")
    lim.failed("a"), lim.failed("a")
    lim.reset()
    assert not lim.blocked("a")


def test_check_raises_429_with_retry_after():
    lim, _ = make()
    lim.check("a")
    lim.failed("a"), lim.failed("a")
    with pytest.raises(HTTPException) as err:
        lim.check("x", "a")
    assert err.value.status_code == 429
    assert err.value.headers["Retry-After"] == "60"
    assert "1 minute" in err.value.detail


def test_a_try_counts_from_its_start_and_can_be_forgiven():
    lim, now = make()
    first = lim.begin("a")
    now[0] = 1
    lim.begin("a")
    assert lim.blocked("a")
    lim.forgive("a", first)
    assert not lim.blocked("a")
    lim.forgive("a", first)  # forgiving twice takes back nothing more
    assert lim._recent("a") == 1
    lim.forgive("nobody", 0.0)


def test_keys_tried_once_are_swept_once_their_window_passes():
    now = [0.0]
    limiter = FailedAttempts(limit=5, window_seconds=10, clock=lambda: now[0])
    for n in range(100):
        limiter.failed(f"once-{n}@example.com")
    assert len(limiter._seen) == 100
    now[0] = 20.0
    for n in range(FailedAttempts.SWEEP_EVERY):
        limiter.failed("busy@example.com")
    assert set(limiter._seen) == {"busy@example.com"}
