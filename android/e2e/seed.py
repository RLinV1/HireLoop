#!/usr/bin/env python3
"""
Seed data for the Android app's emulator tests (android/CLAUDE.md, "Emulator
tests"), against a running Compose stack (selfhost/docker-compose.yml) with
AUTH_AUTOCONFIRM=true and the `jobs` service scaled to 0, so the only job
postings are the ones written here.

    python3 android/e2e/seed.py --api http://127.0.0.1:8000 --env-file "$GITHUB_ENV"

1. Writes a small feed.json and imports it with the API image's own
   importer (app.scripts.import_jobs), through `docker compose run`, and
   puts each company's logo in the stack's company_logos (one plain square
   each), so the app's cards can draw them with no website read.
2. Signs up a throwaway applicant (random email and password, made here)
   with an experience bank the seeded postings match well above Auto
   Apply's cut-off (pipeline.MIN_MATCH). The API has no company signup
   yet, so there is no company account to sign in with.
3. Gives the applicant a history for the Statistics tab: one application
   applied, one interviewing, one rejected.
4. Checks the matches are exactly the postings the tests expect, then
   writes the credentials as HIRELOOP_E2E_* lines to --env-file (masked in
   the GitHub Actions log).

Standard library only. Nothing here is a secret worth keeping: the stack
lives for one CI job.
"""

import argparse
import datetime
import json
import os
import secrets
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zlib

COMPOSE = ["docker", "compose", "-f", "selfhost/docker-compose.yml"]

DESCRIPTION = (
    "Build backend services in Python and Kotlin on PostgreSQL, shipped in "
    "Docker containers. You will design APIs, write tests and own features "
    "from design to production."
)

# Company names are unique, so each card is found by its company. The tests
# (androidTest/.../Seed.kt) name the same companies: keep both in step.
FRESH = ["Acmeworks", "Brightwave", "Cobaltix", "Driftline", "Emberly", "Fernbrook"]  # 1 day old
OLDER = ["Glacierio", "Harborlight"]  # 9 days old: out of Past 3 Days, in Past 2 Weeks
STALE = ["Ironpeak"]  # 20 days old: outside the two-week window, never dealt
HISTORY = {"Junipera": "applied", "Kestrel Labs": "interviewing", "Lumenrock": "rejected"}  # 2 days old


def domain(company: str) -> str:
    """Each company's website, whose icon seed_logos puts in the stack."""
    return company.lower().replace(" ", "") + ".example"


def png(rgb: tuple[int, int, int], size: int = 128) -> bytes:
    """A plain square PNG of one colour, standard library only. 128 px, as
    the API serves no icon under 40 px (MIN_PX in services/company_logos.py)
    and asks a site again for one under 128 px kept before SIZED_FROM."""
    row = b"\x00" + bytes(rgb) * size
    raw = row * size

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    head = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def seed_logos(companies: list[str]) -> None:
    """Every seeded company's icon, kept fresh in company_logos, so GET
    /company-logos/{domain} serves it with no read of a real website
    (COMPANY_LOGOS=0 in the emulator job)."""
    rows = ",\n".join(
        f"('{domain(c)}', decode('{png((75, 61, 245)).hex()}', 'hex'), 'image/png', now())" for c in companies
    )
    sql = (
        "INSERT INTO company_logos (domain, content, content_type, fetched_at) VALUES\n"
        f"{rows}\nON CONFLICT (domain) DO UPDATE SET content = EXCLUDED.content, "
        "content_type = EXCLUDED.content_type, fetched_at = now();"
    )
    subprocess.run(
        [*COMPOSE, "exec", "-T", "db", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"],
        input=sql.encode(), check=True,
    )


def posting(company: str, days_old: int) -> dict:
    slug = company.lower().replace(" ", "")
    posted = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days_old)
    return {
        "id": f"https://job-boards.greenhouse.io/{slug}/jobs/4000{days_old}",
        "title": "Software Engineer",
        "company": company,
        "apply_url": f"https://job-boards.greenhouse.io/{slug}/jobs/4000{days_old}",
        "experience_level": "new_grad",
        "work_style": "onsite",
        "location": "New York, NY",
        "posted_at": posted.isoformat(timespec="seconds"),
        "logo_url": None,
        "company_domain": domain(company),
        "description": DESCRIPTION,
        "job_type": "full_time",
    }


def feed() -> list[dict]:
    jobs = [posting(c, 1) for c in FRESH] + [posting(c, 9) for c in OLDER]
    jobs += [posting(c, 20) for c in STALE] + [posting(c, 2) for c in HISTORY]
    return jobs


def import_feed(jobs: list[dict]) -> None:
    folder = tempfile.mkdtemp(prefix="hireloop-e2e-feed-")
    os.chmod(folder, 0o755)  # the API image runs as its own user
    path = os.path.join(folder, "feed.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(jobs, f)
    os.chmod(path, 0o644)
    subprocess.run(
        [*COMPOSE, "run", "--rm", "--no-deps", "-v", f"{folder}:/seed:ro", "api",
         ".venv/bin/python", "-m", "app.scripts.import_jobs", "/seed/feed.json",
         "--keywords-limit", "0", "--allow-mass-close"],
        check=True,
    )


class Api:
    def __init__(self, base: str):
        self.base = base.rstrip("/")
        self.token: str | None = None

    def call(self, method: str, path: str, body: dict | None = None, expect: int | None = None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(f"{self.base}{path}", data=data, method=method)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                status, text = res.status, res.read().decode()
        except urllib.error.HTTPError as err:
            status, text = err.code, err.read().decode()
        ok = status == expect if expect is not None else 200 <= status < 300
        if not ok:
            raise SystemExit(f"{method} {path} -> {status}: {text[:400]}")
        return json.loads(text) if text else None

    def sign_in(self, email: str, password: str) -> None:
        self.token = self.call("POST", "/autofill/session", {"email": email, "password": password})["access_token"]


def wait_for(api: Api) -> None:
    for _ in range(60):
        try:
            api.call("GET", "/health")
            return
        except (SystemExit, OSError):
            time.sleep(2)
    raise SystemExit("The API never answered /health.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--api", default="http://127.0.0.1:8000")
    parser.add_argument("--env-file", help="append HIRELOOP_E2E_* lines here (GITHUB_ENV)")
    parser.add_argument("--skip-import", action="store_true", help="the feed is imported already")
    args = parser.parse_args()

    if not args.skip_import:
        import_feed(feed())
        seed_logos(FRESH + OLDER + STALE + list(HISTORY))

    api = Api(args.api)
    wait_for(api)
    run = secrets.token_hex(4)
    email = f"android-e2e-{run}@example.com"
    password = f"E2e-{secrets.token_urlsafe(18)}"
    created = api.call("POST", "/auth/signup", {
        "name": "Riley Tester", "firstName": "Riley", "lastName": "Tester",
        "email": email, "password": password, "accountType": "applicant",
    }, expect=201)
    applicant = created["id"]
    api.sign_in(email, password)
    for entry in (
        {"section": "experience", "title": "Software Engineer", "organization": "Northwind Labs",
         "start_month": "2025-06", "end_kind": "present", "bullets": ["Built Python and Kotlin services on PostgreSQL"]},
        {"section": "education", "title": "Stony Brook University", "degree": "B.S.",
         "field_of_study": "Computer Science", "start_month": "2021-09", "end_month": "2025-05", "end_kind": "month"},
    ):
        api.call("POST", f"/applicants/{applicant}/bank/entries", entry, expect=201)
    for name in ("Python", "Kotlin", "PostgreSQL", "Docker"):
        api.call("POST", f"/applicants/{applicant}/bank/skills", {"name": name}, expect=201)

    # Every seeded posting in the window should be a match, history included.
    matches = api.call("GET", f"/applicants/{applicant}/auto-apply/matches?size=50")
    by_company = {m["company"]: m for m in matches}
    expected = set(FRESH) | set(OLDER) | set(HISTORY)
    if set(by_company) != expected:
        print(json.dumps([{k: m.get(k) for k in ("company", "match", "posted_at")} for m in matches], indent=1))
        raise SystemExit(f"Matches were {sorted(by_company)}, expected {sorted(expected)}.")

    for company, stage in HISTORY.items():
        job = by_company[company]["id"]
        api.call("POST", f"/applicants/{applicant}/applications", {"job_id": job})
        api.call("PUT", f"/applicants/{applicant}/applications/{job}/stage", {"stage": stage})

    print(f"Seeded {len(by_company)} matches for {email}; history: {', '.join(HISTORY)}.")
    if args.env_file:
        if os.environ.get("GITHUB_ACTIONS") == "true":
            print(f"::add-mask::{password}")
        with open(args.env_file, "a", encoding="utf-8") as f:
            f.write(f"HIRELOOP_E2E_EMAIL={email}\n")
            f.write(f"HIRELOOP_E2E_PASSWORD={password}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
