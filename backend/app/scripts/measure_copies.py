"""Measure the board copies rules (`app.scraper.board_copies`) on a feed file.

    uv run python -m app.scripts.measure_copies feed.json.gz [--show 20]

Reads a `feed.json` (or the snapshot's `feed.json.gz`), with no database, and
prints three counts, each with examples:

- **joined**: copies the rules would close into another job. Read every one:
  a wrong join hides a real job.
- **left apart**: pairs on two boards of one company with the same title words
  in one place that the rules leave as two jobs (weeks apart, two postings of
  one board, two numbers on one Workday site). These are the misses to weigh.
- **one board**: pairs of one board with the same title and place text, which
  are several openings and never join.

Measured on the 2026-12-31 snapshot (3,499 postings): 28 joined (BGE's campus
board, Astera Labs' early-career board), none of them wrong, and 6 pairs left
apart: BMO's two requisitions on one Workday site, think-cell's two openings on
each of two boards (4 pairs) and an mthree job put up on two boards 11 days apart.
"""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import gzip
import json
import uuid
from pathlib import Path

from app.scraper.board_copies import Stored, _same_place, board_of, find_copies
from app.scraper.same_job import Places, company_key
from app.services.location_resolver import LocationResolver

_STATES = Path(__file__).resolve().parents[2] / "alembic" / "versions" / "6b5bd2831d18_seed_us_states.py"


def _states() -> dict[str, str]:
    import re

    return dict(re.findall(r"\('(US-[A-Z]{2})', '([^']+)'\)", _STATES.read_text()))


def _read(path: Path) -> list[dict]:
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as file:
        return json.load(file)


def _when(text: str | None) -> dt.datetime | None:
    return dt.datetime.fromisoformat(text) if text else None


def measure(rows: list[dict], places: Places) -> dict[str, list]:
    stored = [
        Stored(uuid.uuid5(uuid.NAMESPACE_URL, row["apply_url"]), row["apply_url"], row["company"], row["title"],
               row.get("location"), row.get("experience_level") == "student", _when(row.get("posted_at")), None,
               bool(row.get("description")))
        for row in rows if row.get("apply_url") and row.get("company")
    ]
    joined = find_copies(stored, places)
    dropped = {drop.id for _, drop in joined} | {keep.id for keep, _ in joined}
    groups: dict[tuple, list[Stored]] = collections.defaultdict(list)
    for job in stored:
        title, _ = places.read(job.title, job.location, job.student)
        groups[(company_key(job.company), title.words)].append(job)
    apart, one_board = [], []
    for group in groups.values():
        for i, one in enumerate(group):
            for other in group[i + 1:]:
                if one.id in dropped and other.id in dropped:
                    continue
                if not _same_place(places, one.location, other.location):
                    continue
                if board_of(one.apply_url) != board_of(other.apply_url):
                    apart.append((one, other))
                elif one.location == other.location:
                    one_board.append((one, other))
    return {"joined": joined, "left apart": apart, "one board": one_board}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("feed", type=Path)
    parser.add_argument("--show", type=int, default=20)
    args = parser.parse_args()
    places = Places(LocationResolver({"US", "CA", "GB", "ZZ"}, _states()))
    rows = _read(args.feed)
    print(f"{len(rows):,} postings")
    for name, pairs in measure(rows, places).items():
        print(f"\n{name}: {len(pairs):,}")
        for one, other in pairs[: args.show]:
            print(f"  {one.company} | {one.title} | {one.location}\n    {one.apply_url}\n    {other.apply_url}")


if __name__ == "__main__":
    main()
