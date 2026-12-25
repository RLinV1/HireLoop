import uuid
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import event, text

from app.deps import get_signed_in_applicant_id
from app.main import app
from app.models.preferences import Applicant_Preferences
from app.queries.jobs import similar
from tests.test_saved_jobs import _seed_applicant

pytestmark = pytest.mark.anyio


def _row(title="Data Engineer", company="Globex", similarity=0.9, job_type=None):
    return SimpleNamespace(
        title=title, company_name=company, similarity=similarity, job_type=job_type, company_domain=None
    )


SOURCE = _row(title="Backend Engineer", company="Acme")


def _titles(rows):
    return [(row.company_name, row.title) for row in similar.pick_similar(SOURCE, rows)]


def test_nearest_first_and_at_most_four():
    rows = [_row(company=f"C{n}", similarity=0.8 + n / 100) for n in range(6)]

    assert [company for company, _ in _titles(rows)] == ["C5", "C4", "C3", "C2"]


def test_a_job_that_is_not_close_enough_never_shows():
    close = _row(company="Close", similarity=similar.MIN_SIMILARITY)
    far = _row(company="Far", similarity=similar.MIN_SIMILARITY - 0.001)

    assert _titles([far, close]) == [("Close", "Data Engineer")]


def test_copies_of_the_job_and_of_each_other_are_left_out():
    rows = [
        _row("Backend Engineer (Remote)", "Acme, Inc.", 0.99),
        _row("Data Engineer", "Globex", 0.95),
        _row("Data Engineer", "Globex LLC", 0.94),
        _row("Backend Engineer", "Globex", 0.93),
    ]

    assert _titles(rows) == [("Globex", "Data Engineer"), ("Globex", "Backend Engineer")]


def test_at_most_two_from_one_company():
    rows = [
        _row("Data Engineer", "Globex", 0.99),
        _row("Web Engineer", "Globex", 0.98),
        _row("ML Engineer", "Globex Inc", 0.97),
        _row("Data Engineer", "Initech", 0.96),
    ]

    assert _titles(rows) == [("Globex", "Data Engineer"), ("Globex", "Web Engineer"), ("Initech", "Data Engineer")]


def _vector(near: int) -> str:
    return "[" + ",".join(["0.1"] * near + ["-0.1"] * (768 - near)) + "]"


async def _seed(database, company: str, near: int | None = 750, *, title="Engineer", days=1,
                status="published", source=None) -> str:
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (title, company_name, apply_url, status, experience_level,"
                " posted_at, source, embedding) VALUES (:title, :company, :url, :status, 'new_grad',"
                " now() - make_interval(days => :days), :source, CAST(:vector AS vector)) RETURNING id"
            ),
            {"title": title, "company": company, "url": f"https://jobs.example/{uuid.uuid4().hex}",
             "status": status, "days": days, "source": source,
             "vector": None if near is None else _vector(near)},
        )
        await session.commit()
    return str(job)


async def _get(job: str) -> list[dict]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(f"/jobs/{job}/similar")
    assert res.status_code == 200, res.text
    return res.json()


async def test_a_visitor_gets_the_close_listed_jobs_nearest_first(database):
    job = await _seed(database, "Acme", 768)
    second = await _seed(database, "Globex", 720)
    first = await _seed(database, "Initech", 750)
    await _seed(database, "Unrelated", 650)
    await _seed(database, "Old", 760, days=30)
    await _seed(database, "Closed", 760, status="closed")
    await _seed(database, "Unembedded", None)

    found = await _get(job)

    assert [j["id"] for j in found] == [first, second]
    assert "description" not in found[0]


async def test_copies_in_many_places_do_not_use_up_the_rows_read(database, monkeypatch):
    monkeypatch.setattr(similar, "NEAREST", 3)
    job = await _seed(database, "Acme", 768)
    for _ in range(4):
        await _seed(database, "Acme", 768)
    other = await _seed(database, "Globex", 750)

    assert [j["id"] for j in await _get(job)] == [other]


async def test_nothing_without_a_vector_or_for_no_such_job(database):
    job = await _seed(database, "Acme", None)
    await _seed(database, "Globex")

    assert await _get(job) == []
    assert await _get(str(uuid.uuid4())) == []


async def test_saved_applied_and_hidden_jobs_leave_only_their_owners_list(database, monkeypatch):
    me = uuid.uuid4()
    await _seed_applicant(database, me)
    job = await _seed(database, "Acme", 768)
    saved = await _seed(database, "Saved")
    applied = await _seed(database, "Applied")
    hidden = await _seed(database, "Hidden", source="simplify")
    other = await _seed(database, "Other")
    async with database() as session:
        session.add(Applicant_Preferences(applicant_id=me, hidden_job_sites=["simplify"]))
        for posting, stage in ((saved, "saved"), (applied, "applied")):
            await session.execute(
                text(
                    "INSERT INTO job_applications (applicant_id, job_id, stage, applied_at)"
                    " VALUES (:a, :j, CAST(:s AS application_stage),"
                    " CASE WHEN :applied THEN now() END)"
                ),
                {"a": me, "j": posting, "s": stage, "applied": stage == "applied"},
            )
        await session.commit()

    monkeypatch.setitem(app.dependency_overrides, get_signed_in_applicant_id, lambda: me)
    assert [j["id"] for j in await _get(job)] == [other]

    monkeypatch.delitem(app.dependency_overrides, get_signed_in_applicant_id)
    assert {j["id"] for j in await _get(job)} == {saved, applied, hidden, other}


async def test_the_similar_query_reads_the_hnsw_index(database):
    job = await _seed(database, "Acme", 768)
    await _seed(database, "Globex")
    ran = []
    engine = database.kw["bind"]

    def record(conn, cursor, statement, parameters, context, executemany):
        if "<=>" in statement and "LIMIT" in statement:
            ran.append((statement, parameters))

    event.listen(engine.sync_engine, "before_cursor_execute", record)
    try:
        async with database() as session:
            assert await similar.similar_jobs(session, uuid.UUID(job), uuid.uuid4())
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record)

    statement, parameters = ran[0]
    async with engine.connect() as conn:
        await conn.execute(similar._INDEX_ORDER)
        plan = "\n".join((await conn.exec_driver_sql("EXPLAIN " + statement, tuple(parameters))).scalars())
    assert "job_postings_embedding_hnsw_idx" in plan, plan
