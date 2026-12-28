"""Exercise Workday from a host without updating its feed or database."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from workit_scraper import shortlist
from workit_scraper.__main__ import load_boards, scrape
from workit_scraper.polite import Robots

# Public boards in the catalog, across Workday data centers and fields.
SAMPLE = {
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


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("cxs", "sitemap"))
    parser.add_argument("--boards", type=Path, default=Path("boards.csv"))
    args = parser.parse_args()
    os.environ["JOBS_WORKDAY_SITEMAPS"] = "1" if args.mode == "sitemap" else "0"
    boards = [b for b in load_boards(args.boards) if b.ats == "workday" and b.token in SAMPLE]
    if not boards:
        parser.error("No Workday sample boards were found")
    scanned, stats, _, _ = scrape(boards, Robots(), {})
    recent = {
        job.apply_url: job for job in scanned
        if job.posted_at and shortlist.recent(job)
        and shortlist.classify_with_description(job.title, job.description)
    }
    print(json.dumps({
        "mode": args.mode,
        "boards": len(boards),
        "outcomes": stats.by_provider.get("workday", {}),
        "unread": stats.unread,
        "recent_jobs": len(recent),
        "examples": [
            {"company": job.company, "title": job.title, "date": job.posted_at}
            for job in list(recent.values())[:5]
        ],
    }, ensure_ascii=False), flush=True)
    return 0 if recent else 1


if __name__ == "__main__":
    raise SystemExit(main())
