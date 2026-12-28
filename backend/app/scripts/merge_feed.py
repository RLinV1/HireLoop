"""Add the jobs a home computer read to a new feed.json.

    uv run python -m app.scripts.merge_feed FEED EXTRA

The Scrape jobs workflow (.github/workflows/scrape-jobs.yml) runs this before it
publishes the feed. EXTRA is the `home-postings` branch's file, which
`scraper/publish_from_home.py` pushes. Its recent Workday and iCIMS postings that
FEED lacks, by link or posting number, are added, newest first like the rest. One
the scraper's store holds but left out (closings.json, beside FEED) stays out.

EXTRA that cannot be read changes nothing: the scraper's own feed must still be
published.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from app.scraper.snapshot import not_held, parse_feed, recent_elsewhere


def merge(rows: list[dict], extra: bytes, closed: set[str]) -> list[dict]:
    listings = recent_elsewhere(parse_feed(extra))
    held = closed | {row["apply_url"] for row in rows}
    added = [
        row.model_dump(mode="json", exclude_unset=True, exclude_computed_fields=True)
        for row in not_held(listings, held)
    ]
    return sorted([*rows, *added], key=lambda row: row["posted_at"] or "", reverse=True)


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 2:
        print(__doc__, file=sys.stderr)
        return 2
    path, extra = Path(args[0]), Path(args[1])
    rows = json.loads(path.read_text(encoding="utf-8"))
    closings = path.with_name("closings.json")
    closed = set(json.loads(closings.read_text(encoding="utf-8"))) if closings.is_file() else set()
    try:
        merged = merge(rows, extra.read_bytes(), closed)
    except Exception as exc:
        print(f"{extra} was not added: {type(exc).__name__}: {str(exc)[:300]}")
        return 0
    path.write_text(json.dumps(merged, indent=1) + "\n", encoding="utf-8")
    print(f"{path}: added {len(merged) - len(rows)} jobs read from home")
    return 0


if __name__ == "__main__":
    sys.exit(main())
