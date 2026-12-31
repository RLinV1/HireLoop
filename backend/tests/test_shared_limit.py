import asyncio

import pytest
from fastapi import HTTPException
from sqlalchemy import text

from app.services.shared_limit import SharedLimit, clear_expired

pytestmark = pytest.mark.anyio


def make(limit=2, window=600, name="test"):
    return SharedLimit(name, limit, window)


async def _age(database, seconds):
    async with database() as s:
        await s.execute(
            text("UPDATE limited_tries SET expires_at = expires_at - make_interval(secs => :s)"), {"s": seconds})
        await s.commit()


async def _rows(database):
    async with database() as s:
        return (await s.scalars(text("SELECT key FROM limited_tries"))).all()


async def test_a_second_process_sees_the_first_ones_tries(database):
    await make().begin("a@example.com")
    await make().begin("a@example.com")
    with pytest.raises(HTTPException) as err:
        await make().begin("a@example.com")
    assert err.value.status_code == 429
    assert 595 <= int(err.value.headers["Retry-After"]) <= 600
    assert "10 minutes" in err.value.detail
    await make().begin("b@example.com")
    await make(name="other").begin("a@example.com")


async def test_the_window_slides_and_a_refused_try_does_not_count(database):
    limit = make()
    await limit.begin("a")
    await _age(database, 400)
    await limit.begin("a")
    for _ in range(3):
        with pytest.raises(HTTPException) as err:
            await limit.begin("a")
    assert 195 <= int(err.value.headers["Retry-After"]) <= 200
    await _age(database, 200)
    await limit.begin("a")


async def test_a_try_can_be_taken_back_and_a_success_forgets_all(database):
    limit = make()
    first = await limit.begin("a")
    await limit.begin("a")
    await limit.forgive(first)
    await limit.forgive(first)
    await limit.begin("a")
    await limit.succeeded("a")
    assert await _rows(database) == []


async def test_tries_sent_at_once_cannot_all_pass(database):
    limit = make()
    answers = await asyncio.gather(*(limit.begin("a") for _ in range(6)), return_exceptions=True)
    assert sum(isinstance(answer, HTTPException) for answer in answers) == 4


async def test_no_email_is_stored_and_only_expired_rows_are_cleared(database):
    await make(window=60).begin("old@example.com")
    await make().begin("new@example.com")
    assert not any("example" in key for key in await _rows(database))
    await _age(database, 61)
    await clear_expired()
    assert len(await _rows(database)) == 1
