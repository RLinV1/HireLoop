"""The self-hosted stack's job refresh loop (app/scripts/job_refresh.py): a
round at start, a failed round never ends the loop, and the keyword step
asks only the local Ollama, never Scout's SCOUT_* chain."""

from __future__ import annotations

import asyncio

import pytest

from app.scripts import job_refresh
from app.services import local_models

pytestmark = pytest.mark.anyio

SMALL_ROUND = job_refresh.small_round


@pytest.fixture(autouse=True)
def small_rounds(monkeypatch) -> list[bool]:
    ran: list[bool] = []

    async def fake_small(*, lists: bool) -> dict:
        ran.append(lists)
        return {}

    monkeypatch.setattr(job_refresh, "small_round", fake_small)
    return ran


@pytest.fixture(autouse=True)
def _no_snapshot(monkeypatch):
    """No test here seeds from the snapshot or sweeps: neither the database
    nor GitHub is reached (tests/test_job_snapshot.py covers both)."""
    async def no_seed() -> None:
        return None

    async def no_sweep(engine) -> int:
        return 0

    monkeypatch.setattr(job_refresh, "seed_once", no_seed)
    monkeypatch.setattr(job_refresh, "sweep", no_sweep)
    monkeypatch.setattr(job_refresh, "add_missing", no_sweep)
    monkeypatch.setattr(job_refresh, "close_gone_links", no_sweep)


@pytest.fixture(autouse=True)
def clean_ups(monkeypatch) -> list[str]:
    done: list[str] = []

    async def fake_clean_up(engine) -> int:
        done.append("clean up")
        return 3

    monkeypatch.setattr(job_refresh, "clean_up", fake_clean_up)
    return done


@pytest.fixture(autouse=True)
def retags(monkeypatch) -> list[str]:
    done: list[str] = []

    async def fake_retag(engine) -> int:
        done.append("retag")
        return 0

    monkeypatch.setattr(job_refresh, "retag", fake_retag)
    return done


@pytest.fixture(autouse=True)
def list_reads(monkeypatch) -> list[str]:
    reads: list[str] = []

    async def fake_read() -> None:
        reads.append("lists")

    monkeypatch.setattr(job_refresh, "read_lists_once", fake_read)
    return reads


async def test_the_lists_are_read_before_the_first_round(monkeypatch, list_reads) -> None:
    async def fake_round(**kwargs) -> dict:
        list_reads.append("round")
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_SNAPSHOT", "0")
    monkeypatch.delenv("JOBS_LISTS", raising=False)
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert list_reads == ["lists", "round"]

    list_reads.clear()
    monkeypatch.setenv("JOBS_LISTS", "0")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert list_reads == ["round"]


async def test_the_snapshot_seeds_before_the_first_round(monkeypatch) -> None:
    order: list[str] = []

    async def fake_seed() -> None:
        order.append("seed")

    async def fake_round(**kwargs) -> dict:
        order.append("round")
        return {}

    monkeypatch.setattr(job_refresh, "seed_once", fake_seed)
    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.delenv("JOBS_SNAPSHOT", raising=False)
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert order == ["seed", "round"]

    order.clear()
    monkeypatch.setenv("JOBS_SNAPSHOT", "0")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert order == ["round"]


async def test_a_failed_seed_still_runs_the_round(monkeypatch) -> None:
    async def broken_seed(engine) -> int:
        raise RuntimeError("bad snapshot")

    class Engine:
        async def dispose(self) -> None:
            return None

    monkeypatch.undo()
    monkeypatch.setattr(job_refresh, "seed", broken_seed)
    monkeypatch.setattr(job_refresh, "get_engine", Engine)
    await job_refresh.seed_once()  # logged, not raised


def test_the_keyword_model_is_the_local_ollama_alone(monkeypatch) -> None:
    # A hosted chain set up for Scout must not reach the keyword step.
    monkeypatch.setenv("SCOUT_BASE_URL", "https://api.example-hosted.com/v1")
    monkeypatch.setenv("SCOUT_API_KEY", "secret")
    monkeypatch.setenv(
        "SCOUT_ENDPOINTS", '[{"base_url": "https://hosted.example/v1", "model": "m"}]'
    )
    monkeypatch.delenv("JOBS_OLLAMA_URL", raising=False)
    monkeypatch.delenv("JOBS_OLLAMA_MODEL", raising=False)
    only = job_refresh.local_endpoint()
    assert only.base_url == "http://ollama:11434/v1"
    assert only.model == "qwen3.5:4b"
    assert only.api_key is None
    assert only.temperature == local_models.OLLAMA_TEMPERATURE
    # The chain is that endpoint alone.
    assert [e for e, _ in job_refresh.local_llm()._endpoints] == [only]


def test_the_ollama_address_and_model_can_change(monkeypatch) -> None:
    monkeypatch.setenv("JOBS_OLLAMA_URL", "http://localhost:11434/v1")
    monkeypatch.setenv("JOBS_OLLAMA_MODEL", "qwen3:8b")
    only = job_refresh.local_endpoint()
    assert (only.base_url, only.model) == ("http://localhost:11434/v1", "qwen3:8b")


def test_the_model_saved_in_settings_is_used_unless_env_names_one(monkeypatch) -> None:
    monkeypatch.delenv("JOBS_OLLAMA_MODEL", raising=False)
    assert job_refresh.local_endpoint("qwen3.5:9b").model == "qwen3.5:9b"
    monkeypatch.setenv("JOBS_OLLAMA_MODEL", "qwen3:8b")
    assert job_refresh.local_endpoint("qwen3.5:9b").model == "qwen3:8b"


async def test_a_failed_round_does_not_end_the_loop(monkeypatch) -> None:
    calls: list[bool] = []

    async def fake_round(*, full: bool, keywords_limit: int, **_) -> dict:
        calls.append(full)
        if len(calls) == 1:
            raise RuntimeError("database restarting")
        return {"boards_read": 1}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    # A tiny interval: about 3.6 ms between rounds.
    monkeypatch.setenv("JOBS_REFRESH_HOURS", "0.000001")
    monkeypatch.setenv("JOBS_REFRESH_FULL_FIRST", "1")
    task = asyncio.create_task(job_refresh.main(once=False))
    for _ in range(200):
        await asyncio.sleep(0.01)
        if len(calls) >= 3:
            break
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert len(calls) >= 3
    # Only the first round is a full read.
    assert calls[0] is True and not any(calls[1:])


async def test_once_runs_one_round(monkeypatch) -> None:
    calls: list[int] = []

    async def fake_round(*, full: bool, keywords_limit: int, **_) -> dict:
        calls.append(keywords_limit)
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_KEYWORDS_PER_ROUND", "7")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert calls == [7]


async def test_zero_hours_runs_one_round_then_idles(monkeypatch) -> None:
    # Exiting would let Compose restart the container straight into another round.
    calls: list[bool] = []

    async def fake_round(*, full: bool, keywords_limit: int, **_) -> dict:
        calls.append(full)
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_REFRESH_HOURS", "0")
    task = asyncio.create_task(job_refresh.main(once=False))
    await asyncio.sleep(0.1)
    assert not task.done()
    assert len(calls) == 1
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task


@pytest.mark.parametrize("hours", ["3", "0"])
async def test_a_round_that_found_the_lease_held_tries_again_soon(monkeypatch, hours) -> None:
    calls: list[bool] = []

    async def fake_round(*, full: bool, keywords_limit: int, **_) -> dict:
        calls.append(full)
        return {"lease_held": True} if len(calls) < 3 else {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setattr(job_refresh, "LEASE_RETRY_SECONDS", 0.001, raising=False)
    monkeypatch.setenv("JOBS_REFRESH_HOURS", hours)
    monkeypatch.setenv("JOBS_REFRESH_FULL_FIRST", "1")
    task = asyncio.create_task(job_refresh.main(once=False))
    await asyncio.sleep(0.3)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert calls == [True, True, True]


async def test_a_held_lease_skips_keywords(monkeypatch) -> None:
    async def fake_cycle(engine, *, full: bool, **_) -> dict:
        return {"lease_held": True}

    async def no_keywords(*args, **kwargs) -> int:
        raise AssertionError("keywords read while another cycle holds the lease")

    class FakeEngine:
        async def dispose(self) -> None:
            pass

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "_extract_keywords", no_keywords)
    summary = await job_refresh.one_round(full=False, keywords_limit=100)
    assert summary == {"lease_held": True, "keywords": 0}


async def test_a_round_that_read_no_board_says_to_check_the_network(monkeypatch, caplog) -> None:
    async def fake_round(*, full: bool, keywords_limit: int, **_) -> dict:
        return {"boards_ok": 0, "boards_unchanged": 0, "boards_failed": 40}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert "EXTRA_CA_FILE" in caplog.text


async def test_chosen_model_ends_its_read_so_keywords_can_begin() -> None:
    # _extract_keywords calls conn.begin() on the same connection; a read
    # left in its autobegun transaction made that raise every round.
    class Result:
        def scalar_one_or_none(self):
            return "qwen3.5:4b"

    class Conn:
        open = False

        async def execute(self, statement):
            self.open = True
            return Result()

        async def rollback(self):
            self.open = False

    conn = Conn()
    assert await job_refresh.chosen_model(conn) == "qwen3.5:4b"
    assert conn.open is False


async def test_local_on_reads_the_switch_and_defaults_off() -> None:
    class Conn:
        def __init__(self, value):
            self.value, self.open = value, False

        async def execute(self, statement):
            if isinstance(self.value, Exception):
                raise self.value
            self.open = True
            value = self.value

            class Result:
                def scalar_one_or_none(self):
                    return value

            return Result()

        async def rollback(self):
            self.open = False

    on = Conn(True)
    assert await job_refresh.local_on(on) is True and on.open is False
    assert await job_refresh.local_on(Conn(None)) is False  # no row
    assert await job_refresh.local_on(Conn(False)) is False
    assert await job_refresh.local_on(Conn(RuntimeError("no column"))) is False


async def test_lists_can_be_turned_off(monkeypatch) -> None:
    seen: list[bool] = []

    async def fake_round(*, full: bool, keywords_limit: int, lists: bool = True) -> dict:
        seen.append(lists)
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_LISTS", "0")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    monkeypatch.delenv("JOBS_LISTS")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert seen == [False, True]


async def test_a_failed_list_step_keeps_the_round(monkeypatch) -> None:
    async def fake_cycle(engine, *, full: bool, **_) -> dict:
        return {"boards_ok": 3}

    async def broken_lists(engine, **_) -> dict:
        raise RuntimeError("raw.githubusercontent.com unreachable")

    class FakeEngine:
        async def dispose(self) -> None:
            pass

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "refresh_lists", broken_lists)
    summary = await job_refresh.one_round(full=False, keywords_limit=0)
    assert summary == {"boards_ok": 3, "keywords": 0, "old_rows_deleted": 3}


@pytest.mark.parametrize("lists", [True, False])
async def test_the_boards_postings_reach_the_list_step(monkeypatch, lists) -> None:
    given = []

    async def fake_cycle(engine, *, full: bool, seen) -> dict:
        given.append(seen)
        return {"boards_ok": 3}

    async def fake_lists(engine, *, seen) -> dict:
        given.append(seen)
        return {}

    class FakeEngine:
        async def dispose(self) -> None:
            pass

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "refresh_lists", fake_lists)
    await job_refresh.one_round(full=False, keywords_limit=0, lists=lists)
    if lists:
        assert given[0] is given[1] is not None
    else:
        assert given == [None]


async def test_every_start_files_the_jobs_under_this_versions_roles(monkeypatch, retags) -> None:
    async def fake_round(**kwargs) -> dict:
        retags.append("round")
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_SNAPSHOT", "0")
    await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    assert retags == ["retag", "round"]


async def test_a_failed_retag_still_runs_the_round(monkeypatch) -> None:
    async def broken(engine) -> int:
        raise RuntimeError("no database")

    monkeypatch.setattr(job_refresh, "retag", broken)
    await job_refresh.retag_once()


async def test_the_snapshots_jobs_are_added_before_the_lists(monkeypatch) -> None:
    order: list[str] = []

    async def fake_cycle(engine, *, full: bool, **_) -> dict:
        return {}

    async def fake_add(engine) -> int:
        order.append("snapshot")
        return 2

    async def fake_lists(engine, **_) -> dict:
        order.append("lists")
        return {}

    class FakeEngine:
        async def dispose(self) -> None:
            pass

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "add_missing", fake_add)
    async def fake_describe(engine) -> dict:
        order.append("details")
        return {}

    monkeypatch.setattr(job_refresh, "refresh_lists", fake_lists)
    monkeypatch.setattr(job_refresh, "describe_lists", fake_describe)
    monkeypatch.delenv("JOBS_SNAPSHOT", raising=False)
    summary = await job_refresh.one_round(full=False, keywords_limit=0)
    assert order == ["snapshot", "lists", "details"]
    assert summary["snapshot_added"] == 2


@pytest.mark.parametrize("held", [False, True])
async def test_a_round_deletes_old_rows_unless_another_holds_the_lease(monkeypatch, clean_ups, held) -> None:
    class FakeEngine:
        async def dispose(self) -> None:
            pass

    async def fake_cycle(engine, **kwargs) -> dict:
        return {"lease_held": held}

    async def nothing(engine) -> int:
        return 0

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "notify_followers", nothing)
    monkeypatch.setattr(job_refresh, "backfill_logos", nothing)
    summary = await job_refresh.one_round(full=False, keywords_limit=0, lists=False)
    assert clean_ups == ([] if held else ["clean up"])
    assert summary.get("old_rows_deleted") == (None if held else 3)


async def test_a_clean_up_that_fails_keeps_the_round(monkeypatch) -> None:
    class FakeEngine:
        async def dispose(self) -> None:
            pass

    async def fake_cycle(engine, **kwargs) -> dict:
        return {}

    async def nothing(engine) -> int:
        return 0

    async def broken(engine) -> int:
        raise RuntimeError("no database")

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh, "run_cycle", fake_cycle)
    monkeypatch.setattr(job_refresh, "notify_followers", nothing)
    monkeypatch.setattr(job_refresh, "backfill_logos", nothing)
    monkeypatch.setattr(job_refresh, "clean_up", broken)
    summary = await job_refresh.one_round(full=False, keywords_limit=0, lists=False)
    assert "old_rows_deleted" not in summary


async def _loop_until(done) -> None:
    task = asyncio.create_task(job_refresh.main(once=False))
    for _ in range(300):
        await asyncio.sleep(0.01)
        if done():
            break
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task


def _full_rounds(monkeypatch, order: list[str]) -> None:
    async def fake_round(**kwargs) -> dict:
        order.append("full")
        return {}

    monkeypatch.setattr(job_refresh, "one_round", fake_round)
    monkeypatch.setenv("JOBS_SNAPSHOT", "0")
    monkeypatch.delenv("JOBS_HOURLY", raising=False)


async def test_small_rounds_run_between_full_ones(monkeypatch) -> None:
    order: list[str] = []

    async def fake_small(*, lists: bool) -> dict:
        order.append("small")
        return {}

    _full_rounds(monkeypatch, order)
    monkeypatch.setattr(job_refresh, "small_round", fake_small)
    monkeypatch.setattr(job_refresh, "SMALL_ROUND_SECONDS", 0.1, raising=False)
    monkeypatch.setenv("JOBS_REFRESH_HOURS", str(0.35 / 3600))
    await _loop_until(lambda: order.count("full") >= 2)
    first, second = [i for i, name in enumerate(order) if name == "full"][:2]
    between = order[first + 1:second]
    assert between and set(between) == {"small"} and len(between) <= 3


async def test_a_failing_small_round_does_not_end_the_loop(monkeypatch, caplog) -> None:
    order: list[str] = []

    async def broken(*, lists: bool) -> dict:
        order.append("small")
        raise RuntimeError("database restarting")

    _full_rounds(monkeypatch, order)
    monkeypatch.setattr(job_refresh, "small_round", broken)
    monkeypatch.setattr(job_refresh, "SMALL_ROUND_SECONDS", 0.05, raising=False)
    monkeypatch.setenv("JOBS_REFRESH_HOURS", str(0.12 / 3600))
    await _loop_until(lambda: order.count("full") >= 3)
    assert order.count("full") >= 3 and "small" in order
    assert "Small round failed" in caplog.text


@pytest.mark.parametrize(("env", "once"), [({"JOBS_HOURLY": "0"}, False), ({"JOBS_REFRESH_HOURS": "0"}, False), ({}, True)])
async def test_no_small_round_when_off_or_for_one_round(monkeypatch, small_rounds, env, once) -> None:
    order: list[str] = []
    _full_rounds(monkeypatch, order)
    monkeypatch.setattr(job_refresh, "SMALL_ROUND_SECONDS", 0.01, raising=False)
    monkeypatch.setenv("JOBS_REFRESH_HOURS", str(0.05 / 3600))
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    if once:
        await asyncio.wait_for(job_refresh.main(once=True), timeout=5)
    else:
        await _loop_until(lambda: len(order) >= 3)
    assert order and small_rounds == []


def _small_steps(monkeypatch, order: list, *, held: bool = False) -> None:
    class FakeEngine:
        async def dispose(self) -> None:
            order.append("dispose")

    def read(since):
        order.append("read")
        return "found"

    async def since(engine):
        return None

    async def cycle(engine, *, small: bool, seen) -> dict:
        assert small
        order.append("boards")
        return {"lease_held": True} if held else {"boards_ok": 2}

    async def apply(engine, *, read, only_new: bool, seen=None) -> dict:
        assert only_new and read() == "found"
        order.append("lists" if seen is None else "lists again")
        return {}

    async def join(engine) -> int:
        order.append("join")
        return 0

    async def notify(engine) -> int:
        order.append("notify")
        return 0

    monkeypatch.setattr(job_refresh, "get_engine", FakeEngine)
    monkeypatch.setattr(job_refresh.public_lists, "read", read)
    monkeypatch.setattr(job_refresh, "history_since", since)
    monkeypatch.setattr(job_refresh, "run_cycle", cycle)
    monkeypatch.setattr(job_refresh, "refresh_lists", apply)
    monkeypatch.setattr(job_refresh.board_copies, "join_board_copies", join)
    monkeypatch.setattr(job_refresh.board_copies, "on", lambda: True)
    monkeypatch.setattr(job_refresh, "notify_followers", notify)


async def test_a_small_round_reads_the_lists_once_then_boards_then_lists(monkeypatch) -> None:
    order: list[str] = []
    _small_steps(monkeypatch, order)
    await SMALL_ROUND(lists=True)
    assert order == ["read", "lists", "boards", "join", "lists again", "notify", "dispose"]


async def test_a_small_round_without_lists_reads_only_boards(monkeypatch) -> None:
    order: list[str] = []
    _small_steps(monkeypatch, order)
    await SMALL_ROUND(lists=False)
    assert order == ["boards", "join", "notify", "dispose"]


async def test_a_held_lease_ends_a_small_round_after_the_boards(monkeypatch) -> None:
    order: list[str] = []
    _small_steps(monkeypatch, order, held=True)
    assert await SMALL_ROUND(lists=True) == {"lease_held": True}
    assert order == ["read", "lists", "boards", "dispose"]


async def test_a_failed_list_read_does_not_stop_the_boards(monkeypatch) -> None:
    order: list[str] = []
    _small_steps(monkeypatch, order)

    def broken(since):
        raise RuntimeError("raw.githubusercontent.com unreachable")

    monkeypatch.setattr(job_refresh.public_lists, "read", broken)
    await SMALL_ROUND(lists=True)
    assert order == ["boards", "join", "notify", "dispose"]
