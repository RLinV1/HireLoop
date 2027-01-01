#!/usr/bin/env python3
"""Check that a running HireLoop stack works. Standard library only.

Run it after `docker compose -f selfhost/docker-compose.yml up -d --wait`:

    python3 selfhost/smoke_test.py

It signs up a throwaway user the way the web app does (POST /auth/signup),
confirms the email, signs in at Supabase Auth, calls a few signed-in API
routes, then deletes the user (DELETE /auth/me). When sign-in fails it
deletes the user through the Supabase admin API with SERVICE_ROLE_KEY from
the .env file instead, and never prints that key. It exits 1 if a check
fails. Keep it in step with the routes it calls.

    --require-email-confirm   fail when the new user can sign in before the
                              emailed link is opened (a stack that should run
                              with AUTH_AUTOCONFIRM=false; CI sets it)

Two more checks are opt-in, because they need the internet (CI turns both
on, .github/workflows/ci.yml, job "Compose stack"):

    --jobs-wait 600   wait up to 600 s for the Jobs page to have postings
                      (the `jobs` service fills it from the snapshot), then
                      check the API lists them
    --logos           read a real company's logo through the web app
                      (GET /company-logos/{domain}), check it is an image,
                      that the second read is the stack's own copy, and that
                      a domain no posting names is refused
"""

import argparse
import json
import re
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parent / ".env"
results = []


def read_env(path):
    env = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                env[key.strip()] = value.strip().strip("'\"")
    return env


def call(method, url, body=None, headers=None, form=False):
    """Returns (status, parsed JSON or text). Never raises on HTTP errors."""
    data = None
    hdrs = dict(headers or {})
    if body is not None:
        data = json.dumps(body).encode()
        hdrs["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            status, raw = resp.status, resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        status, raw = exc.code, exc.read().decode("utf-8", "replace")
    except (urllib.error.URLError, OSError) as exc:
        return 0, str(exc)
    try:
        return status, json.loads(raw)
    except ValueError:
        return status, raw


def fetch(url, timeout=60):
    """GET returning (status, content type, body bytes). Never raises on HTTP errors."""
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.headers.get("Content-Type", ""), resp.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.headers.get("Content-Type", ""), exc.read()
    except (urllib.error.URLError, OSError) as exc:
        return 0, "", str(exc).encode()


# The first bytes of each image kind the API serves (services/company_logos.py).
IMAGE_MAGIC = (b"\x89PNG", b"\xff\xd8\xff", b"GIF8", b"RIFF", b"\x00\x00\x01\x00", b"<svg", b"<?xml")


def check(name, fn):
    """fn returns a short detail string, or raises AssertionError/Exception."""
    try:
        detail = fn() or ""
        results.append(True)
        print(f"PASS  {name}" + (f"  ({detail})" if detail else ""))
        return True
    except Exception as exc:
        results.append(False)
        print(f"FAIL  {name}  ({exc})")
        return False


def expect(status_got, want, payload):
    if status_got not in want:
        text = payload if isinstance(payload, str) else json.dumps(payload)
        raise AssertionError(f"HTTP {status_got}: {text[:200]}")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--api", default="http://localhost:8000")
    ap.add_argument("--web", default="http://localhost:3000")
    ap.add_argument("--supabase", default="http://localhost:54321")
    ap.add_argument("--mailpit", default="http://localhost:8025")
    ap.add_argument("--env-file", default=str(ENV_FILE), help="default: selfhost/.env next to this script")
    ap.add_argument("--keep-user", action="store_true", help="do not delete the test user")
    ap.add_argument("--jobs-wait", type=int, default=0, metavar="SECONDS",
                    help="wait this long for postings on the Jobs page, then check them (0: skip)")
    ap.add_argument("--logos", action="store_true",
                    help="read a real company's logo through the web app (needs the internet)")
    ap.add_argument("--require-email-confirm", action="store_true",
                    help="fail if the new user can sign in before confirming the email")
    args = ap.parse_args()
    api, web, sb, mail = (u.rstrip("/") for u in (args.api, args.web, args.supabase, args.mailpit))

    env = read_env(Path(args.env_file))
    anon = env.get("ANON_KEY", "")
    service = env.get("SERVICE_ROLE_KEY", "")
    if not anon:
        print(f"FAIL  read ANON_KEY  (not found in {args.env_file})")
        return 1
    sb_headers = {"apikey": anon}
    state = {}

    def get_ok(url, headers=None, want=(200,)):
        s, p = call("GET", url, headers=headers)
        expect(s, want, p)
        return p

    check("API /health", lambda: get_ok(api + "/health") and "")
    check("API /health/db", lambda: get_ok(api + "/health/db") and "")

    def web_settings():
        site = env.get("SITE_URL") or "http://localhost:3000"
        for page in ("/", "/login"):
            html = str(get_ok(web + page))
            assert ".invalid" not in html, f"{page} still holds a placeholder setting"
            assert "window.hireloopSettings" in html, f"{page} has no settings script"
            assert f'content="{site.rstrip("/")}/' in html, f"{page} has no share image at {site}"
        return ""

    check("Web pages hold this stack's settings", web_settings)
    check("Supabase auth health", lambda: get_ok(sb + "/auth/v1/health", sb_headers) and "")
    check("Web sign-in page", lambda: get_ok(web + "/login") and "")
    check("Web sign-up page", lambda: get_ok(web + "/signup") and "")

    if args.jobs_wait:
        def jobs_listed():
            deadline = time.monotonic() + args.jobs_wait
            while True:
                s, p = call("GET", api + "/jobs/count")
                if s == 200 and p.get("jobs", 0) > 0:
                    break
                if time.monotonic() > deadline:
                    raise AssertionError(f"no postings after {args.jobs_wait} s (last: HTTP {s} {p})")
                time.sleep(5)
            listed = get_ok(api + "/jobs?limit=500")
            assert listed, "GET /jobs listed nothing while /jobs/count is above 0"
            assert all(j.get("title") and j.get("company") and j.get("apply_url") for j in listed), \
                "a listed posting has no title, company or apply link"
            state["jobs"] = listed
            return f"{p['jobs']} postings"

        check("Jobs page has postings", jobs_listed)
        check("Web Jobs page", lambda: get_ok(web + "/jobs") and "")

    if args.logos:
        def logo():
            jobs = state.get("jobs") or get_ok(api + "/jobs?limit=500")
            counts = {}
            for job in jobs:
                if job.get("company_domain"):
                    counts[job["company_domain"]] = counts.get(job["company_domain"], 0) + 1
            domains = sorted(counts, key=counts.get, reverse=True)[:12]
            assert domains, "no listed posting names its company's website"
            tried = []
            for domain in domains:
                s, kind, body = fetch(f"{web}/company-logos/{domain}")
                tried.append(f"{domain} {s}")
                if s != 200:
                    continue
                assert kind.startswith("image/"), f"{domain}: served as {kind!r}, not an image"
                assert body.lstrip().startswith(IMAGE_MAGIC), f"{domain}: the bytes are not an image"
                again = fetch(f"{api}/company-logos/{domain}")
                assert again[0] == 200 and again[2] == body, \
                    f"{domain}: the second read differs (HTTP {again[0]}), so it was not kept"
                return f"{domain}, {kind}, {len(body)} bytes"
            raise AssertionError("no company's logo was served: " + ", ".join(tried))

        check("Company logo through the web app", logo)

        def unknown_refused():
            domain = f"not-a-posting-{secrets.token_hex(3)}.com"
            s, _, _ = fetch(f"{web}/company-logos/{domain}")
            assert s == 404, f"HTTP {s} for {domain}, which no posting names"

        check("Logo of a domain no posting names is refused", unknown_refused)

    email = f"smoke-{secrets.token_hex(4)}@example.com"
    password = secrets.token_urlsafe(16)

    def signup():
        s, p = call("POST", api + "/auth/signup", {
            "name": "Smoke Test", "firstName": "Smoke", "lastName": "Test",
            "email": email, "password": password, "accountType": "applicant",
        })
        expect(s, (201,), p)
        state["id"] = p["id"]
        return email

    if not check("Sign up (POST /auth/signup)", signup):
        return finish()

    def confirm():
        # With AUTH_AUTOCONFIRM=true there is no email; sign-in works at once.
        s, p = call("POST", sb + "/auth/v1/token?grant_type=password",
                    {"email": email, "password": password}, sb_headers)
        if s == 200:
            if args.require_email_confirm:
                raise AssertionError("the new user signed in before confirming the email "
                                     "(is AUTH_AUTOCONFIRM on?)")
            return "auto-confirmed"
        s, p = call("GET", mail + "/api/v1/search?query=" + urllib.parse.quote("to:" + email))
        if s != 200 or not p.get("messages"):
            raise AssertionError(f"no confirmation email in Mailpit ({mail}) for {email}")
        s, msg = call("GET", mail + "/api/v1/message/" + p["messages"][0]["ID"])
        expect(s, (200,), msg)
        m = re.search(r"token_hash=([\w-]+)&(?:amp;)?type=(\w+)", msg.get("HTML", "") + msg.get("Text", ""))
        if not m:
            raise AssertionError("no confirmation link in the email")
        s, p = call("POST", sb + "/auth/v1/verify",
                    {"type": m.group(2), "token_hash": m.group(1)}, sb_headers)
        expect(s, (200,), p)
        return "confirmed from the Mailpit email"

    check("Confirm email", confirm)

    def sign_in():
        s, p = call("POST", sb + "/auth/v1/token?grant_type=password",
                    {"email": email, "password": password}, sb_headers)
        expect(s, (200,), p)
        state["jwt"] = p["access_token"]

    if not check("Sign in (Supabase password grant)", sign_in):
        # No token, so DELETE /auth/me would get 401: the admin API instead.
        return finish(cleanup=(api, sb, service, args.keep_user, state, email))

    auth = {"Authorization": "Bearer " + state["jwt"]}

    def me():
        p = get_ok(api + "/auth/me", auth)
        assert p["email"] == email, "wrong account returned"
        state["id"] = p["id"]
        return p["account_type"]

    check("GET /auth/me", me)
    aid = state.get("id", "")
    check("GET profile", lambda: get_ok(f"{api}/applicants/{aid}/profile", auth) and "")
    check("GET resumes", lambda: get_ok(f"{api}/applicants/{aid}/resumes", auth) and "")
    check("GET documents", lambda: get_ok(f"{api}/applicants/{aid}/documents", auth) and "")
    check("GET jobs search", lambda: get_ok(api + "/jobs?q=engineer&limit=5", auth) and "")
    check("GET jobs near a city", lambda: get_ok(api + "/jobs/count?near=New+York,+NY&miles=200", auth) and "")
    check("GET site accounts", lambda: get_ok(api + "/site-accounts", auth) and "")

    def mcp():
        s, p = call("POST", api + "/autofill/claude/token", {}, auth)
        expect(s, (200, 201), p)
        s, p = call("POST", api + "/mcp", {
            "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": {"protocolVersion": "2025-03-26", "capabilities": {},
                       "clientInfo": {"name": "hireloop-smoke-test", "version": "1"}},
        }, {"Authorization": "Bearer " + p["token"],
            "Accept": "application/json, text/event-stream"})
        expect(s, (200,), p)
        text = p if isinstance(p, str) else json.dumps(p)
        assert "serverInfo" in text, "no serverInfo in the initialize reply"
        return "initialize ok"

    check("MCP initialize with a personal token", mcp)
    return finish(cleanup=(api, sb, service, args.keep_user, state, email), auth=auth)


def delete_as_admin(sb, service, user_id, email):
    """Deletes the auth user with the service key; the profile row goes by
    cascade. The key is sent only to the Supabase gateway and never printed."""
    if not service:
        raise AssertionError(f"no SERVICE_ROLE_KEY in the .env file, so {email} was left")
    if not user_id:
        raise AssertionError(f"no user id from sign-up, so {email} was left")
    url = f"{sb}/auth/v1/admin/users/{urllib.parse.quote(str(user_id), safe='')}"
    s, p = call("DELETE", url, headers={"apikey": service, "Authorization": "Bearer " + service})
    if s not in (200, 204):
        text = p if isinstance(p, str) else json.dumps(p)
        raise AssertionError(f"HTTP {s}: {text.replace(service, '[SERVICE_ROLE_KEY]')[:200]}, so {email} was left")


def finish(cleanup=None, auth=None):
    if cleanup:
        api, sb, service, keep, state, email = cleanup
        if keep:
            print(f"INFO  kept test user {email}")
        elif auth:
            def delete():
                s, p = call("DELETE", api + "/auth/me", headers=auth)
                expect(s, (200, 204), p)
            check("Delete test user (DELETE /auth/me)", delete)
        else:
            check("Delete test user (Supabase admin API)",
                  lambda: delete_as_admin(sb, service, state.get("id"), email))
    failed = results.count(False)
    print(f"\n{len(results) - failed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
