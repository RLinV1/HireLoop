"""Cut a feed.json down to a size limit, dropping the oldest postings first.

    uv run python -m app.scripts.trim_feed FEED [MAX_MB]

The Scrape jobs workflow (.github/workflows/scrape-jobs.yml) runs this before it
publishes the feed gzipped. GitHub warns at 50 MB a file and refuses 100 MB, and
the feed grows with the number of open postings, so it keeps the gzipped file
under MAX_MB (default 40; 19 MB on 2026-12-12 for 18,604 postings).

The scraper writes the feed newest first (`feed.write`: "the API serves a
prefix of this list"), so cutting from the end drops the oldest and the postings
with no date. Prints what it did; leaves the file alone when it already fits.
"""

from __future__ import annotations

import gzip
import json
import sys
from pathlib import Path

DEFAULT_MAX_MB = 40
# Cut a little more than the estimate says, so one pass is enough.
MARGIN = 0.95


def _gz_size(rows: list) -> int:
    return len(gzip.compress(json.dumps(rows, indent=1).encode(), 6))


def trim(rows: list, max_bytes: int) -> list:
    """The longest prefix of `rows` whose gzipped JSON fits `max_bytes`."""
    size = _gz_size(rows)
    while size > max_bytes and rows:
        keep = max(1, int(len(rows) * max_bytes / size * MARGIN))
        if keep >= len(rows):
            keep = len(rows) - 1
        rows = rows[:keep]
        size = _gz_size(rows)
    return rows


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if not 1 <= len(args) <= 2:
        print(__doc__, file=sys.stderr)
        return 2
    path = Path(args[0])
    max_mb = float(args[1]) if len(args) == 2 else DEFAULT_MAX_MB
    rows = json.loads(path.read_text(encoding="utf-8"))
    kept = trim(rows, int(max_mb * 1024 * 1024))
    if len(kept) == len(rows):
        print(f"{path}: {len(rows)} postings fit in {max_mb:g} MB gzipped; nothing cut")
        return 0
    path.write_text(json.dumps(kept, indent=1) + "\n", encoding="utf-8")
    print(f"{path}: cut {len(rows) - len(kept)} oldest postings, kept {len(kept)}, to fit {max_mb:g} MB gzipped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
