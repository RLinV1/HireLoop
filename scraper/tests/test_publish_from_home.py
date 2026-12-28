"""publish_from_home.py: a home computer's jobs, pushed to their own branch."""

from __future__ import annotations

import gzip
import json
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

import publish_from_home
from workit_scraper import __main__ as run
from workit_scraper.providers import Board
from workit_scraper.store import BoardReads, RunStats, Store, save

WORKDAY = {"apply_url": "https://acme.wd1.myworkdayjobs.com/jobs/job/1", "title": "Intern"}
ICIMS = {"apply_url": "https://careers-acme.icims.com/jobs/12/intern/job", "title": "Intern"}
LEVER = {"apply_url": "https://jobs.lever.co/acme/1", "title": "Intern"}


def git(cwd: Path, *args: str) -> str:
    return subprocess.check_output(["git", *args], cwd=cwd, text=True).strip()


@pytest.fixture
def remote(tmp_path: Path, monkeypatch) -> Path:
    for role in ("AUTHOR", "COMMITTER"):
        monkeypatch.setenv(f"GIT_{role}_NAME", "Test")
        monkeypatch.setenv(f"GIT_{role}_EMAIL", "test@example.test")
    path = tmp_path / "remote.git"
    git(tmp_path, "init", "-q", "--bare", str(path))
    return path


def test_push_replaces_the_branch_with_one_commit(remote: Path) -> None:
    publish_from_home.push([WORKDAY], str(remote))
    publish_from_home.push([WORKDAY, {**WORKDAY, "title": "Analyst"}], str(remote))
    branch = publish_from_home.BRANCH
    assert git(remote, "rev-list", "--count", branch) == "1"
    data = subprocess.check_output(["git", "show", f"{branch}:feed.json.gz"], cwd=remote)
    assert [row["title"] for row in json.loads(gzip.decompress(data))] == ["Intern", "Analyst"]


@pytest.mark.parametrize(
    ("argv", "rows", "pushed", "code"),
    [
        ([], [LEVER, WORKDAY, ICIMS], [[WORKDAY, ICIMS]], 0),
        (["--no-push"], [WORKDAY], [], 0),
        ([], [LEVER], [], 1),
    ],
)
def test_main_pushes_only_the_systems_it_read(
    tmp_path, monkeypatch, argv, rows, pushed, code
) -> None:
    path = tmp_path / "feed.json"
    asked: list[list[str]] = []

    def scrape(args: list[str]) -> int:
        asked.append(args)
        path.write_text(json.dumps(rows), encoding="utf-8")
        return 0

    sent: list[list[dict]] = []
    monkeypatch.setattr(publish_from_home, "FEED_JSON", path)
    monkeypatch.setattr(publish_from_home, "scrape", scrape)
    monkeypatch.setattr(publish_from_home, "origin", lambda: "remote")
    monkeypatch.setattr(publish_from_home, "push", lambda rows, url: sent.append(rows))
    assert publish_from_home.main(argv) == code
    assert asked == [["--only", "workday", "icims", "--not-read-for", "12"]]
    assert sent == pushed


def test_a_failed_scrape_pushes_nothing(monkeypatch) -> None:
    monkeypatch.setattr(publish_from_home, "scrape", lambda args: 1)
    monkeypatch.setattr(publish_from_home, "origin", lambda: "remote")
    monkeypatch.setattr(publish_from_home, "push", lambda rows, url: pytest.fail("pushed"))
    assert publish_from_home.main([]) == 1


def test_only_reads_the_named_hiring_systems(tmp_path, monkeypatch) -> None:
    boards = [
        Board("lever", "acme", "Acme"),
        Board("workday", "acme.wd1/jobs", "Acme"),
        Board("icims", "careers-acme", "Acme"),
    ]
    read: list[Board] = []

    def scrape(due, robots, before):
        read.extend(due)
        return [], RunStats(), [], []

    monkeypatch.setattr(run, "load_boards", lambda path: boards)
    monkeypatch.setattr(run, "scrape", scrape)
    for name in ("JOBS_JSON", "PAGE_HTML", "FEED_JSON", "CLOSINGS_JSON", "METRICS_JSON"):
        monkeypatch.setattr(run, name, tmp_path / name)
    assert run.main(["--only", "workday", "icims", "--boards", str(tmp_path / "boards.csv")]) == 0
    assert read == boards[1:]


def test_a_board_read_in_the_last_hours_is_not_read_again(tmp_path, monkeypatch) -> None:
    fresh, old, never = (Board("workday", f"{name}.wd12/jobs", name) for name in ("a", "b", "c"))
    now = datetime.now(UTC)

    def reads(hours: int) -> BoardReads:
        at = (now - timedelta(hours=hours)).isoformat()
        return BoardReads(first_read_at=at, last_read_at=at)

    read: list[Board] = []

    def scrape(due, robots, before):
        read.extend(due)
        return [], RunStats(), [], []

    for name in ("JOBS_JSON", "PAGE_HTML", "FEED_JSON", "CLOSINGS_JSON", "METRICS_JSON"):
        monkeypatch.setattr(run, name, tmp_path / name)
    boards = {fresh.key: reads(1), old.key: reads(30)}
    save(Store(now.isoformat(), RunStats(), [], boards), tmp_path / "JOBS_JSON")
    monkeypatch.setattr(run, "load_boards", lambda path: [fresh, old, never])
    monkeypatch.setattr(run, "scrape", scrape)
    args = ["--not-read-for", "12", "--boards", str(tmp_path / "boards.csv")]
    assert run.main(args) == 0
    assert read == [never, old]
