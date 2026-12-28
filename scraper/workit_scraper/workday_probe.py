"""Exercise Workday from a host without updating its feed or database."""

from __future__ import annotations

import argparse
import json
import os
from collections import Counter
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from urllib.error import HTTPError

from workit_scraper import shortlist, web
from workit_scraper.__main__ import load_boards, scrape
from workit_scraper.polite import Robots
from workit_scraper.providers import PROVIDERS
from workit_scraper.scheduling import quiet_slot, workday_read_priority

# Public boards in the catalog, across Workday data centers and fields.
SAMPLE = {
    "acushnetgolf.wd12/acu",
    "albemarle.wd5/external",
    "arkbluecross.wd1/abcbs_external_careers",
    "bdo.wd3/bdo",
    "ceritypartners.wd12/ceritypartnerscareers",
    "gh.wd1/gh",
    "goosehead.wd503/careers",
    "hpe.wd5/jobsathpe",
    "plexus.wd504/plexus_careers",
    "roche.wd3/rog-a2o-gene",
    "toppan.wd108/toppan-packaging",
    "willisre.wd107/careers",
    "atriumhospitality.wd5/atriumhospitality",
    "bmo.wd3/campus",
    "brown.wd5/staff-careers-brown",
    "countryfinancial.wd5/countrycorporateinternships",
    "eisneramper.wd1/eisneramperearlycareers",
    "hl.wd1/campus",
    "lseg.wd3/graduate_careers",
    "mufgub.wd3/mufg-earlycareers",
    "pwc.wd3/global_campus_careers",
    "rollsroyce.wd3/intern_graduate",
    "sunlife.wd3/campus",
    "workday.wd5/workday_early_career",
}


def _read_robots(url: str, *, timeout: float) -> bytes:
    try:
        return web.get(url, timeout=timeout)
    except HTTPError as error:
        challenge = error.headers and error.headers.get("cf-mitigated") == "challenge"
        label = " (security challenge)" if challenge else ""
        print(f"{url}: HTTP {error.code}{label}", flush=True)
        raise
    except OSError as error:
        print(f"{url}: {type(error).__name__}: {error}", flush=True)
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("cxs", "sitemap"))
    parser.add_argument("--boards", type=Path, default=Path("boards.csv"))
    parser.add_argument("--board", action="append", help="Workday board token, repeatable")
    parser.add_argument("--all", action="store_true", help="queue the complete Workday catalog")
    args = parser.parse_args()
    if args.all and args.board:
        parser.error("--all and --board cannot be combined")
    os.environ["JOBS_WORKDAY_SITEMAPS"] = "1" if args.mode == "sitemap" else "0"
    tokens = set(args.board) if args.board else SAMPLE
    boards = [
        board for board in load_boards(args.boards)
        if board.ats == "workday" and (args.all or board.token in tokens)
    ]
    if args.all:
        PROVIDERS["workday"] = replace(PROVIDERS["workday"], budget_s=25 * 60)
        slot = quiet_slot(datetime.now(UTC).timestamp())
        boards.sort(key=lambda board: workday_read_priority(board.key, slot))
    if not boards:
        parser.error("No Workday sample boards were found")
    print(f"Queued {len(boards):,} Workday boards in {args.mode} mode.", flush=True)
    scanned, stats, _, _ = scrape(boards, Robots(get=_read_robots), {})
    recent = {
        job.apply_url: job for job in scanned
        if job.posted_at and shortlist.recent(job)
        and shortlist.classify_with_description(job.title, job.description)
    }
    print(json.dumps({
        "mode": args.mode,
        "boards": len(boards),
        "outcomes": stats.by_provider.get("workday", {}),
        "unread": dict(Counter(stats.unread.values())),
        "recent_jobs": len(recent),
        "examples": [
            {"company": job.company, "title": job.title, "date": job.posted_at}
            for job in list(recent.values())[:5]
        ],
    }, ensure_ascii=False), flush=True)
    return 0 if recent else 1


if __name__ == "__main__":
    raise SystemExit(main())
