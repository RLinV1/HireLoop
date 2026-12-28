import asyncio
from types import SimpleNamespace

from sqlalchemy.dialects import postgresql
from workit_scraper import details
from workit_scraper.providers import PAGE_VERSION, Job, Page

from app.scraper.descriptions import commit_description_batch
from app.scripts.import_jobs import Report, _upsert


class Conn:
    def __init__(self):
        self.calls = []

    async def execute(self, statement, params=None):
        self.calls.append((statement, params))
        return []

    async def commit(self):
        pass


def described(ats):
    url = f"https://example.com/{ats}"
    job = Job(
        ats=ats, token="t", company="c", external_id="1", title="The Page's Title",
        apply_url=url, page=Page(version=PAGE_VERSION, description="text", facts=details.Facts()),
    )
    return (SimpleNamespace(apply_url=url, schedule_id=1), job, None)


def test_the_title_a_page_gives_is_written_only_where_the_list_has_a_slug():
    conn = Conn()
    batch = [described("talentbrew"), described("icims"), described("greenhouse")]
    asyncio.run(commit_description_batch(conn, batch))
    statement, params = conn.calls[0]
    assert "title = CASE WHEN jp.source IS NULL THEN COALESCE(v.title, jp.title) ELSE jp.title END" in statement.text
    assert params["titles"] == ["The Page's Title", "The Page's Title", None]


def test_an_import_does_not_put_the_slug_back():
    conn = Conn()
    asyncio.run(_upsert(conn, [{"apply_url": "u", "title": "slug title"}], Report()))
    sql = str(conn.calls[0][0].compile(dialect=postgresql.dialect()))
    update = sql.split("DO UPDATE SET")[1]
    assert "title = CASE WHEN" in update and "lower(excluded.title)" in update
