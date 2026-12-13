"""Check a new feed.json before it replaces the committed snapshot.

    uv run python -m app.scripts.check_feed NEW [OLD]

The Scrape jobs workflow (.github/workflows/scrape-jobs.yml) runs this before
it publishes `scraper/feed.json` to the `job-postings` branch; OLD is the last
published snapshot. Either file may be gzipped. It fails (exit 1) when the new
feed:

- does not parse as `schemas/jobs.py` rows, so the stack's seed step
  (`app/scraper/snapshot.py`) would refuse it;
- is empty;
- holds fewer than half of OLD's postings, which looks like a broken scrape
  (a network outage, a robots.txt that failed to load), not a market change.
  ALLOW_DROP=1 commits it anyway.

Reads no database and imports none of the scraper's code.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from app.scraper.snapshot import parse_feed

DROP_SHARE = 0.5


def check(new: Path, old: Path | None, *, allow_drop: bool) -> str | None:
    """None when NEW may be committed, else why not."""
    try:
        rows = parse_feed(new.read_bytes())
    except Exception as exc:  # pydantic's ValidationError, a bad JSON file
        return f"{new} doesn't match schemas/jobs.py: {exc}"
    if not rows:
        return f"{new} is empty"
    if old is not None and old.is_file() and not allow_drop:
        before = len(parse_feed(old.read_bytes()))
        if len(rows) < DROP_SHARE * before:
            return (
                f"{new} has {len(rows)} postings, under half of the {before} in {old}. "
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
