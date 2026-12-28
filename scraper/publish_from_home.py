"""Read Workday's and iCIMS's boards from this computer and send their jobs to GitHub.

    python publish_from_home.py             # about 15 to 30 minutes, then push
    python publish_from_home.py --no-push   # read only; the jobs stay in feed.json

Workday's bot check refuses most requests from a cloud server and fewer from a
home network. This runs the scraper on those boards only, with its usual pace
and robots.txt checks, and pushes the jobs to the `home-postings` branch of
`origin` as one commit, replaced each time. The Scrape jobs workflow adds them
to the job postings snapshot at its next run (`app.scripts.merge_feed`), which
every stack reads.

It needs git and push access to `origin`. Run it whenever you like: each run
starts with the boards read longest ago, leaves out those read in the last 12
hours, and `jobs.json` keeps earlier jobs.
"""

from __future__ import annotations

import argparse
import gzip
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from workit_scraper import providers
from workit_scraper.__main__ import FEED_JSON
from workit_scraper.__main__ import main as scrape

BRANCH = "home-postings"
SYSTEMS = ("workday", "icims")
NOT_READ_FOR_HOURS = "12"


def origin() -> str:
    return subprocess.check_output(
        ["git", "remote", "get-url", "--push", "origin"], cwd=Path(__file__).parent, text=True
    ).strip()


def push(rows: list[dict], url: str) -> None:
    """Replace `BRANCH` at `url` with one commit holding `rows`."""
    with tempfile.TemporaryDirectory() as folder:

        def git(*args: str) -> None:
            subprocess.run(["git", *args], cwd=folder, check=True)

        git("init", "-q", "-b", BRANCH)
        Path(folder, "feed.json.gz").write_bytes(gzip.compress(json.dumps(rows).encode(), mtime=0))
        git("add", "feed.json.gz")
        git("commit", "-q", "-m", f"chore(data): {len(rows)} job postings read from home")
        git("push", "-q", "--force", url, f"HEAD:refs/heads/{BRANCH}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n\n")[0])
    parser.add_argument("--no-push", action="store_true", help="read only; push nothing")
    args = parser.parse_args(argv)
    url = None if args.no_push else origin()
    if code := scrape(["--only", *SYSTEMS, "--not-read-for", NOT_READ_FOR_HOURS]):
        return code
    links = [providers.PROVIDERS[system].apply_link for system in SYSTEMS]
    rows = [
        row
        for row in json.loads(FEED_JSON.read_text(encoding="utf-8"))
        if any(link.search(row["apply_url"]) for link in links)
    ]
    if not rows:
        print("No jobs found, so nothing was sent.", file=sys.stderr)
        return 1
    if url is None:
        print(f"{len(rows):,} jobs found. Nothing sent (--no-push).")
        return 0
    push(rows, url)
    print(f"Sent {len(rows):,} jobs to the {BRANCH} branch. The next Scrape jobs run adds them.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
