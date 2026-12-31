"""A stand-in HireLoop API and website for the iOS app's UI tests.

GitHub's macOS runners have no Docker, so the Compose stack can't run next
to the iOS simulator. This server answers the routes the app uses the way
the real API does (backend/app/routers/autofill.py, auth.py, auto_apply.py),
with one throwaway applicant and a few made-up job postings, and serves a
tiny page as the website. Standard library only; it listens on loopback
only and never reaches the internet.

    python3 ios/e2e/fake_server.py            # API :8765, website :8766

The tests reset it with POST /__reset, read it with GET /__state and add a
new posting with POST /__post_job.
"""

from __future__ import annotations

import argparse
import base64
import json
import secrets
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

EMAIL = "ios-tests@example.com"
PASSWORD = "not-a-real-password-123"
CONTRACT = Path(__file__).resolve().parents[2] / "shared" / "app-contract.json"
APPLICANT_ID = "8f6f6c8e-2b51-4d7e-9a0c-1d2e3f4a5b6c"

# A 16 px indigo PNG: the one company logo the stand-in keeps (northwind.example).
LOGO_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mPwd3tKEmIY1TCqYfhqAABe7noQUGj3EgAAAABJRU5ErkJggg=="
)

LOCK = threading.Lock()
STATE: dict = {}


def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(days_ago: float) -> str:
    return (now() - timedelta(days=days_ago)).isoformat()


def job(n: int, title: str, company: str, days_ago: float, match: int, work_style: str = "hybrid", sponsors: bool = False) -> dict:
    return {
        "id": f"00000000-0000-4000-8000-{n:012d}",
        "title": title,
        "company": company,
        "apply_url": f"https://boards.greenhouse.io/example/jobs/{n}",
        "location_label": "New York, NY",
        "work_style": work_style,
        "experience_level": "experienced",
        "min_years_experience": None,
        "sponsorship": "sponsors" if sponsors else None,
        "job_type": "full_time",
        "posted_at": iso(days_ago),
        "salary_min": 120000,
        "salary_max": 150000,
        "salary_period": "year",
        "match": match,
        "highlights": [{"text": "Python", "met": True}, {"text": "5 years of Go", "met": False}],
        # The stand-in's own: where the job is and its role, for Location and Role.
        "place": "US-NY",
        "role": "software_engineer",
        "start_term": None,
    }


def reset() -> None:
    """Fresh data. Call with LOCK held."""
    STATE.clear()
    # Settings > Auto Apply, as backend/app/schemas/auto_apply_settings.py defaults it.
    STATE["auto_apply"] = {
        "enabled": False, "submit_for_me": True, "tick_terms": True, "swipe_deck": False,
        "create_account_for_me": True, "submit_without_review": False,
    }
    # PUTs of those settings that the stand-in took: one per switch change.
    STATE["auto_apply_saves"] = 0
    STATE["jobs"] = [
        {**job(1, "Backend Engineer", "Northwind", 1, 92), "company_domain": "northwind.example"},
        {**job(2, "iOS Engineer", "Contoso", 2, 88, work_style="remote"), "company_domain": "contoso.example",
         "place": "US-CA", "role": "mobile_engineer", "start_term": "summer-2027"},
        job(3, "Data Engineer", "Fabrikam", 5, 81, sponsors=True),
        job(4, "Platform Engineer", "Tailspin", 9, 77),
        job(5, "Site Reliability Engineer", "Litware", 12, 70),
    ]
    applied = [
        ("applied", job(91, "Frontend Engineer", "Adatum", 10, 60), 3),
        ("interviewing", job(92, "Mobile Engineer", "Proseware", 15, 60), 9),
        ("rejected", job(93, "Systems Engineer", "Lucerne", 30, 60), 40),
        # Not sent yet: Statistics counts both as In progress, as the web app's Tracker does.
        ("saved", job(94, "QA Engineer", "Wingtip", 4, 60), None),
        ("in_progress", job(95, "Build Engineer", "Woodgrove", 4, 60), None),
    ]
    STATE["stages"] = {}
    STATE["applications"] = {}
    for stage, j, days in applied:
        STATE["applications"][j["id"]] = {
            "job": j, "stage": stage, "added_at": iso((days or 2) + 1),
            "applied_at": iso(days) if days is not None else None, "open": True,
        }
    STATE["tokens"] = {}
    STATE["refresh"] = {}
    STATE["log"] = []
    # Each logo request: the domain and the Authorization header it came with ("" for none).
    STATE["logos"] = []


# GET /jobs/locations and /jobs/facets, as the real routes answer (backend routers/jobs.py).
LOCATIONS = [
    {"code": "US", "label": "United States", "jobs": 5},
    {"code": "US-NY", "label": "New York", "jobs": 4},
    {"code": "US-CA", "label": "California", "jobs": 1},
]
FACETS = {
    "role": [
        {"value": "software_engineer", "label": "Software Engineer", "jobs": 4},
        {"value": "mobile_engineer", "label": "Mobile Engineer", "jobs": 1},
    ],
    "start_term": [{"value": "summer-2027", "jobs": 1}],
    "work_style": [],
}


def recent_matches(posted_within: int | None, size: int, query: dict) -> list[dict]:
    """As the real route filters (backend routers/jobs.py read_filters): within a group any choice, groups combine."""
    window = min(posted_within or 14, 14)
    cutoff = now() - timedelta(days=window)
    out = []
    for j in STATE["jobs"]:
        if j["id"] in STATE["applications"]:
            continue
        if datetime.fromisoformat(j["posted_at"]) < cutoff:
            continue
        if query.get("work_style") and j["work_style"] not in query["work_style"]:
            continue
        if query.get("job_type") and j["job_type"] not in query["job_type"]:
            continue
        if query.get("experience") and j["experience_level"] not in query["experience"]:
            continue
        if query.get("visa") == ["sponsors"] and j["sponsorship"] != "sponsors":
            continue
        places = query.get("location", [])
        if places and not any(j["place"] == p or j["place"].startswith(p + "-") for p in places):
            continue
        if query.get("role") and j["role"] not in query["role"]:
            continue
        if query.get("start_term") and j["start_term"] not in query["start_term"]:
            continue
        if query.get("min_pay"):
            if j["salary_period"] != query.get("pay_per", [""])[0] or j["salary_max"] < int(query["min_pay"][0]):
                continue
        out.append(j)
    return sorted(out, key=lambda j: -j["match"])[:size]


def new_session() -> dict:
    access, refresh = secrets.token_urlsafe(16), secrets.token_urlsafe(16)
    STATE["tokens"][access] = True
    STATE["refresh"][refresh] = True
    return {
        "access_token": access,
        "refresh_token": refresh,
        "expires_at": int((now() + timedelta(hours=1)).timestamp()),
        "email": EMAIL,
    }


class Api(BaseHTTPRequestHandler):
    web_url = "http://localhost:8766"

    def log_message(self, fmt, *args):  # quiet
        pass

    def reply(self, status: int, body=None) -> None:
        data = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        if body is not None:
            self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def body(self) -> dict:
        n = int(self.headers.get("Content-Length") or 0)
        if not n:
            return {}
        try:
            return json.loads(self.rfile.read(n))
        except ValueError:
            return {}

    def authed(self) -> bool:
        scheme, _, token = (self.headers.get("Authorization") or "").partition(" ")
        return scheme.lower() == "bearer" and STATE["tokens"].get(token.strip(), False)

    def route(self, method: str) -> None:
        url = urlparse(self.path)
        parts = [p for p in url.path.split("/") if p]
        query = parse_qs(url.query)
        with LOCK:
            STATE.setdefault("log", []).append(f"{method} {url.path}")
            if method == "POST" and url.path == "/__reset":
                reset()
                return self.reply(204)
            if method == "POST" and url.path == "/__post_job":
                # A new posting, as a scrape adds one while the app sits in the background.
                STATE["jobs"].append(job(6, "Mobile Platform Engineer", "Relecloud", 0, 95))
                return self.reply(204)
            if method == "GET" and url.path == "/__state":
                apps = {k: v["stage"] for k, v in STATE["applications"].items()}
                return self.reply(200, {"applications": apps, "tokens": len(STATE["tokens"]), "logos": STATE["logos"], "auto_apply": STATE["auto_apply"], "auto_apply_saves": STATE["auto_apply_saves"]})
            if method == "GET" and len(parts) == 2 and parts[0] == "company-logos":
                # Public, as the real route is (backend/app/routers/company_logos.py).
                STATE["logos"].append({"domain": parts[1], "auth": self.headers.get("Authorization") or ""})
                if parts[1] != "northwind.example":
                    return self.reply(404, {"detail": "No logo"})
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(LOGO_PNG)))
                self.end_headers()
                self.wfile.write(LOGO_PNG)
                return None
            if method == "GET" and url.path == "/app-contract":
                return self.reply(200, json.loads(CONTRACT.read_text(encoding="utf-8")))
            if method == "GET" and url.path == "/autofill/config":
                return self.reply(200, {"service": "workit-autofill", "version": 1, "web_url": self.web_url})
            if method == "POST" and url.path == "/autofill/session":
                b = self.body()
                if b.get("email", "").lower() != EMAIL or b.get("password") != PASSWORD:
                    return self.reply(401, {"detail": "Wrong email or password."})
                return self.reply(200, new_session())
            if method == "POST" and url.path == "/autofill/session/refresh":
                token = self.body().get("refresh_token", "")
                if not STATE["refresh"].pop(token, False):
                    return self.reply(401, {"detail": "Signed out. Sign in again."})
                return self.reply(200, new_session())
            if method == "POST" and url.path == "/autofill/session/logout":
                scheme, _, token = (self.headers.get("Authorization") or "").partition(" ")
                STATE["tokens"].pop(token.strip(), None)
                return self.reply(204)
            if not self.authed():
                return self.reply(401, {"detail": "Not signed in."})
            if method == "GET" and url.path == "/jobs/locations":
                return self.reply(200, LOCATIONS)
            if method == "GET" and url.path == "/jobs/facets":
                return self.reply(200, FACETS)
            if method == "GET" and url.path == "/auth/me":
                return self.reply(200, {"id": APPLICANT_ID, "email": EMAIL, "full_name": "iOS Tests", "account_type": "applicant"})
            if len(parts) < 3 or parts[0] != "applicants" or parts[1] != APPLICANT_ID:
                return self.reply(404, {"detail": "Not found"})
            rest = parts[2:]
            apps = STATE["applications"]
            jobs = {j["id"]: j for j in STATE["jobs"]}
            if method == "GET" and rest == ["auto-apply", "settings"]:
                return self.reply(200, STATE["auto_apply"])
            if method == "PUT" and rest == ["auto-apply", "settings"]:
                b = self.body()
                keys = set(STATE["auto_apply"])
                if set(b) - keys or not all(isinstance(b.get(k, True), bool) for k in keys):
                    return self.reply(422, {"detail": "Invalid settings."})
                STATE["auto_apply"] = {**STATE["auto_apply"], **b}
                STATE["auto_apply_saves"] += 1
                return self.reply(200, STATE["auto_apply"])
            if method == "GET" and rest == ["auto-apply", "matches"]:
                within = query.get("posted_within", [None])[0]
                size = int(query.get("size", ["20"])[0])
                return self.reply(200, recent_matches(int(within) if within else None, size, query))
            if method == "GET" and rest == ["applications", "stages"]:
                return self.reply(200, [{"job_id": k, "stage": a["stage"], "applied_at": a["applied_at"]} for k, a in apps.items()])
            if method == "GET" and rest == ["applications"]:
                return self.reply(200, list(apps.values()))
            if method == "POST" and rest == ["applications"]:
                job_id = self.body().get("job_id", "")
                if job_id not in jobs:
                    return self.reply(404, {"detail": "That job isn't one auto apply can fill."})
                if apps.get(job_id, {}).get("stage", "skipped") == "skipped":
                    apps[job_id] = {"job": jobs[job_id], "stage": "queued", "added_at": iso(0), "applied_at": None, "open": True}
                return self.reply(200, {"job_id": job_id, "stage": apps[job_id]["stage"]})
            if len(rest) >= 2 and rest[0] == "applications":
                job_id = rest[1]
                if method == "GET" and len(rest) == 2:
                    if job_id not in apps:
                        return self.reply(404, {"detail": "You have no application for that job."})
                    return self.reply(200, apps[job_id])
                if method == "DELETE" and len(rest) == 2:
                    if apps.get(job_id, {}).get("stage") != "queued":
                        return self.reply(409, {"detail": "The extension already started this job."})
                    del apps[job_id]
                    return self.reply(204)
                if rest[2:] == ["pass"] and method == "POST":
                    if job_id not in jobs:
                        return self.reply(404, {"detail": "Not found"})
                    if job_id not in apps:
                        apps[job_id] = {"job": jobs[job_id], "stage": "skipped", "added_at": iso(0), "applied_at": None, "open": True}
                    return self.reply(200, {"job_id": job_id, "stage": apps[job_id]["stage"]})
                if rest[2:] == ["pass"] and method == "DELETE":
                    if apps.get(job_id, {}).get("stage") == "skipped":
                        del apps[job_id]
                    return self.reply(204)
            return self.reply(404, {"detail": "Not found"})

    def do_GET(self):
        self.route("GET")

    def do_POST(self):
        self.route("POST")

    def do_DELETE(self):
        self.route("DELETE")

    def do_PUT(self):
        self.route("PUT")


PAGE = """<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>HireLoop</title></head>
<body style="font-family: -apple-system; padding: 24px">
<h1>HireLoop website</h1>
<p><a href="/jobs">Jobs page</a></p>
<p><a href="https://example.com/">Another site</a></p>
</body></html>"""

JOBS = """<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Jobs</title></head>
<body style="font-family: -apple-system; padding: 24px"><h1>The Jobs page</h1><p><a href="/">Home</a></p></body></html>"""


class Web(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        page = JOBS if urlparse(self.path).path == "/jobs" else PAGE
        data = page.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-port", type=int, default=8765)
    parser.add_argument("--web-port", type=int, default=8766)
    args = parser.parse_args()
    Api.web_url = f"http://localhost:{args.web_port}"
    with LOCK:
        reset()
    api = ThreadingHTTPServer(("127.0.0.1", args.api_port), Api)
    web = ThreadingHTTPServer(("127.0.0.1", args.web_port), Web)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    print(f"API on http://127.0.0.1:{args.api_port}, website on {Api.web_url}", flush=True)
    api.serve_forever()


if __name__ == "__main__":
    main()
