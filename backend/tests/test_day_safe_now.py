import datetime

from tests.conftest import day_safe_now

UTC = datetime.UTC


def _clock(*times):
    ticks = iter(times)
    return lambda: next(ticks)


def test_a_time_well_before_midnight_is_used_as_it_is():
    at = datetime.datetime(2026, 12, 17, 23, 50, 0, 500, tzinfo=UTC)
    slept = []
    assert day_safe_now(_clock(at), slept.append) == at.replace(microsecond=0)
    assert slept == []


def test_a_time_just_before_midnight_waits_for_the_next_day():
    before = datetime.datetime(2026, 12, 17, 23, 59, 30, tzinfo=UTC)
    after = datetime.datetime(2026, 12, 18, 0, 0, 1, tzinfo=UTC)
    slept = []
    got = day_safe_now(_clock(before, after), slept.append)
    assert slept == [31.0]
    assert got.date() == datetime.date(2026, 12, 18)
