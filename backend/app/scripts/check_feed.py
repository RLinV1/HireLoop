"""Check a new feed.json before it replaces the committed snapshot.

    uv run python -m app.scripts.check_feed NEW [OLD]

The Scrape jobs workflow (.github/workflows/scrape-jobs.yml) runs this before
it publishes `scraper/feed.json` to the `job-postings` branch; OLD is the last
published snapshot. Either file may be gzipped. It fails (exit 1) when the new
feed:

- does not parse as `schemas/jobs.py` rows, so the stack's seed step
  (`app/scraper/snapshot.py`) would refuse it;
- is empty;
- holds fewer than half of OLD's postings still inside the Jobs page's
  window (RECENT_DAYS: posted in the last two weeks, or undated), which looks
  like a broken scrape (a network outage, a robots.txt that failed to load),
  not a market change. Postings that aged out of the window are no loss: the
  scraper leaves them out on purpose. ALLOW_DROP=1 commits it anyway.

Reads no database and imports none of the scraper's code.
"""

from __future__ import annotations

import datetime as dt
import os
import sys
from pathlib import Path

from app.schemas.jobs import JobListing
from app.scraper.constants import RECENT_DAYS
from app.scraper.snapshot import parse_feed

DROP_SHARE = 0.5


def still_recent(rows: list[JobListing], now: dt.datetime) -> int:
    """How many rows the next feed should still hold: posted within
    RECENT_DAYS of `now`, or with no date (the scraper dates those by when it
    first saw them, which the feed does not carry)."""
    cutoff = now - dt.timedelta(days=RECENT_DAYS)
    return sum(1 for row in rows if (at := _when(row.posted_at)) is None or at >= cutoff)


def _when(stamp: str | None) -> dt.datetime | None:
    if not stamp:
        return None
    try:
        at = dt.datetime.fromisoformat(stamp)
    except ValueError:
        return None
    return at if at.tzinfo else at.replace(tzinfo=dt.UTC)


def check(
    new: Path, old: Path | None, *, allow_drop: bool, now: dt.datetime | None = None
) -> str | None:
    """None when NEW may be committed, else why not."""
    try:
        rows = parse_feed(new.read_bytes())
    except Exception as exc:  # pydantic's ValidationError, a bad JSON file
        return f"{new} doesn't match schemas/jobs.py: {exc}"
    if not rows:
        return f"{new} is empty"
    if old is not None and old.is_file() and not allow_drop:
        before = still_recent(parse_feed(old.read_bytes()), now or dt.datetime.now(dt.UTC))
        if len(rows) < DROP_SHARE * before:
            return (
                f"{new} has {len(rows)} postings, under half of the {before} in {old} "
                f"from the last {RECENT_DAYS} days. "
                "That looks like a broken scrape; run the workflow by hand with allow_drop to commit it."
            )
    return None


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if not 1 <= len(args) <= 2:
        print(__doc__, file=sys.stderr)
        return 2
    new = Path(args[0])
    old = Path(args[1]) if len(args) == 2 else None
    problem = check(new, old, allow_drop=os.environ.get("ALLOW_DROP", "").strip() == "1")
    if problem:
        print(problem, file=sys.stderr)
        return 1
    print(f"{new}: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
