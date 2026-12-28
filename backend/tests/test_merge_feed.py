"""app/scripts/merge_feed.py: a home computer's jobs join the snapshot."""

import datetime as dt
import gzip
import json

from app.scripts.merge_feed import main

NOW = dt.datetime.now(dt.UTC)
HOST = "https://acme.wd1.myworkdayjobs.com/jobs/job/"


def _row(url: str, days: int | None = 1) -> dict:
    return {
        "id": url, "title": "Software Engineer Intern", "company": "Acme", "apply_url": url,
        "experience_level": "student", "work_style": None, "location": "Austin, TX",
        "posted_at": None if days is None else (NOW - dt.timedelta(days=days)).isoformat(),
        "logo_url": None, "description": None, "job_type": "internship", "salary": None,
        "salary_min": None, "salary_max": None, "salary_currency": None, "salary_period": None,
        "min_years_experience": None, "start_term": None, "sponsorship": None, "repost": False,
        "roles": [],
    }


def _merge(tmp_path, feed: list[dict], extra: bytes, closings: dict | None = None) -> list[str]:
    path, other = tmp_path / "feed.json", tmp_path / "extra.json.gz"
    path.write_text(json.dumps(feed), encoding="utf-8")
    other.write_bytes(extra)
    if closings is not None:
        (tmp_path / "closings.json").write_text(json.dumps(closings), encoding="utf-8")
    assert main([str(path), str(other)]) == 0
    return [row["apply_url"] for row in json.loads(path.read_text(encoding="utf-8"))]


def _gz(rows: list[dict]) -> bytes:
    return gzip.compress(json.dumps(rows).encode())


def test_adds_recent_jobs_newest_first(tmp_path) -> None:
    lever = "https://jobs.lever.co/acme/"
    feed = [_row(lever + "new", 1), _row(HOST + "held", 3), _row(lever + "undated", None)]
    extra = [
        _row(HOST + "held", 2), _row(HOST + "added", 2), _row(HOST + "old", 30),
        _row(HOST + "undated", None), _row(lever + "other", 1), _row(HOST + "closed", 1),
    ]
    assert _merge(tmp_path, feed, _gz(extra), {HOST + "closed": "gone_from_board"}) == [
        lever + "new", HOST + "added", HOST + "held", lever + "undated",
    ]


def test_the_same_posting_under_another_link_is_not_added(tmp_path) -> None:
    held = HOST + "Austin/Intern_R-123456"
    icims = "https://careers-acme.icims.com/jobs/1234/intern/job"
    copy = "https://acme.wd1.myworkdayjobs.com/en-US/campus/job/Austin/Intern_R-123456/apply"
    extra = [_row(copy), _row(icims), _row("https://careers-acme.icims.com/jobs/1234/login")]
    assert _merge(tmp_path, [_row(held, 2)], _gz(extra)) == [icims, held]


def test_a_broken_file_leaves_the_feed_alone(tmp_path) -> None:
    feed = [_row(HOST + "1")]
    for extra in (b"not json", _gz([{"apply_url": HOST + "2"}]), b"\x1f\x8bbroken"):
        assert _merge(tmp_path, feed, extra) == [HOST + "1"]
