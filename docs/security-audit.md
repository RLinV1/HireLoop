# Security tests: audit

What HireLoop's tests protect today, where they leave gaps, and the tests
added to close the clearest ones. Audit of `main` on 2026-12-12. The rules
the tests enforce live in `backend/CLAUDE.md` (Auth),
`backend/app/routers/CLAUDE.md` and `extension/README.md`; this page does not
repeat them.

## Summary

Authorization, token checks, the extension's message rules and the
connector's redirect rules hold. No High finding. Top findings, most severe
first:

1. **Medium. Company logo reads can be steered inside the network (DNS
   rebinding).** `_check_host` checks a host's addresses, then httpx looks the
   name up again to connect (`backend/app/services/company_logos.py:83`,
   `:167`). A domain whose DNS changes between the two can reach a private
   address. The route is public (`backend/app/routers/company_logos.py:24`),
   and any signed-in applicant can make a domain "known" by adding a job by
   link (`backend/app/services/added_logos.py:71`,
   `backend/app/queries/applications.py:319`). Only GET, only ports 80 and
   443, and only an answer that looks like an image is kept, so it is mostly
   blind. Fixed by #104 (2026-12-12): requests now go to the checked address.
   `test_security_ssrf.py` checks it.
2. **Medium. The web app sends no anti-framing header.** `frontend/next.config.ts`
   has no `headers()`, so any site can frame HireLoop's pages (clickjacking on
   the Password Manager, Delete account, Connect Claude's consent page). Only `/app-session`
   sets `X-Frame-Options` and `frame-ancestors`. New test:
   `frontend/src/lib/security-config.test.ts`. Fixed 2026-12-13
   (`docs/audit-2026-12-13.md`): every other page sends `SAMEORIGIN` and
   `frame-ancestors 'self'`.
3. **Low. Baseline headers are missing on web pages.** No `nosniff`,
   `Referrer-Policy` or HSTS, and Next's `X-Powered-By` is on
   (`frontend/next.config.ts:6`). Same test file. Fixed 2026-12-13, except
   HSTS, which stays the edge's job.
4. **Low. Control characters pass the LaTeX escape.** `escape()` turns only CR
   and LF into spaces (`backend/app/services/resume_render/__init__.py:72`,
   `:590`). A form feed is `\par` in LaTeX and DEL is an invalid character, so
   either fails the user's own compile. Not code execution. New test:
   `test_security_latex.py`. Fixed 2026-12-13: both escapes drop them.
5. **Low. A bank entry's link has no scheme check.** `link` is free text
   (`backend/app/schemas/bank.py:87`, `:206`) and goes into `\href`
   (`backend/app/services/resume_render/jakes.py:167`), so a `javascript:`
   link can reach the PDF. Profile links are checked (`web_link`). Fixed
   2026-12-13: only http, https and mailto links are printed as links
   (`linkable`, tested in `test_security_latex.py`).
6. **Low. A DOCX upload can be a zip bomb.** `is_docx` reads
   `[Content_Types].xml` whole (`backend/app/services/text_extraction.py:260`),
   and extraction reads `document.xml` whole. A 5 MB upload can inflate to
   gigabytes in memory. Signed-in users only. Fixed 2026-12-13: a file that
   unpacks past 100 MB or 2,000 entries is not read
   (`test_text_extraction.py`).
7. **Low. No CI runs any test.** The workflows are `openspec`, `release`,
   `scrape-jobs` and `versions`. Every test below runs only by hand. Closed:
   `.github/workflows/ci.yml` runs the suites on every pull request.

Deliberate and noted, not findings: any signed-in account may read any
applicant's avatar (`backend/app/routers/avatars.py:115`); FastAPI's `/docs`,
`/redoc` and `/openapi.json` are public; the MCP transport turns off its Host
check because every call carries a token (`backend/app/connector/server.py:77`).

## Second audit, 2026-12-24

`main` at `8dc18290`: the API's routes, the website's route handlers and
actions, the extension's message checks, the desktop and phone apps' web
views, the deploy edge and the workflows. Dependency and Terraform scans
report nothing open (one Python advisory is skipped until 2027-01-22, with its
reason in `ci.yml`).

1. **Medium. The website's password sign-in had no limit on wrong
   passwords.** It called Auth directly, as did Settings' current-password
   check, and Auth answered 200 wrong passwords in a row for one email on a
   local stack. Turnstile slows this only where it is set up. Fixed: both go
   through `POST /autofill/session`, which stops after 5 per email in 15
   minutes and 30 per address. Tests: `test_autofill_helper_unit.py`,
   `api-answer.test.ts`, `security-config.test.ts`. The trade: someone can
   keep an email locked by failing on purpose; a password reset or Google
   sign-in still gets its owner in.
2. **Low. Pages allowed plugins and a changed base address.** Fixed: the
   Content-Security-Policy adds `object-src 'none'` and `base-uri 'self'`. It
   has no `script-src` yet, which would need a nonce on Next's inline scripts.
3. **Low. Dependabot alerts were off for the GitHub repository**, so a new
   advisory showed only in the next CI run. Fixed: Raymond turned on alerts and
   security updates the same day. A fork has to turn on its own (Settings >
   Advanced Security).

## Third audit, 2026-12-25

`main` at `6b6496ec`: the code added since the second audit (Gmail reading,
interview prep, invite-only sign-up, followed and hidden companies), then the
sign-in paths, lookups by id, outbound requests, the website's redirects and
HTML, the extension's messages, the desktop and phone apps' web views, the
Compose stack, the live edge and the workflows. No High finding. This was a
targeted read, not every line.

1. **Medium. A crafted email could stall the API.** Gmail reading stripped
   HTML with patterns whose time grows with the square of the text: 80 KB took
   12 seconds, on the one thread that serves every request. Anyone who knows
   the address could send one. Self-hosted stacks only, with Gmail suggestions
   on. Fixed: it uses `page_fetch.text_of`, a real HTML reader, on at most
   500,000 characters, off the main thread.
2. **Medium. A crafted resume could stall the API, on the live site too.** The
   parser's patterns slow down the same way on runs of unusual spaces
   (no-break, em space) and on very long lines: 2,000 characters in a few lines
   took 13 seconds. Signed-in users only. Fixed in
   `text_extraction._tidy_lines`: every kind of space is collapsed, a line is
   split at 2,000 characters and a text ends at 100,000. An upload is parsed
   off the main thread. Text stored before this is not tidied again.
3. **Low. Four GitHub Actions were pinned to a tag, not a commit**
   (`ci.yml`, `gmail-mailpit.yml`). Fixed, and
   `test_every_action_is_pinned_to_a_commit` keeps it so.

Tests: `test_security_slow_text.py`, `test_security_repo_hygiene.py`. A new
pattern over text a stranger wrote needs a case there.

Still open: Pillow's `ImageMath` advisory (Dependabot alert 1) has no fixed
release; HireLoop never calls `ImageMath`.

## What is covered today

| Area | Tests | Notes |
| --- | --- | --- |
| Token checks | `backend/tests/test_token_clock.py` | Clock leeway, expiry, bad signature, rejection logs hold no token. |
| Sign-in brakes | `test_shared_limit.py`, `test_rate_limit.py`, `test_autofill_helper_unit.py`, `test_app_sign_in.py`, `test_site_accounts.py` (reveal cap), `test_gmail.py` | `SharedLimit`, `FailedAttempts`, the app sign-in hourly cap, the password reveal cap. |
| Signup and accounts | `test_signup.py`, `test_delete_account.py`, `test_sign_in_email.py` | Company signup refused, files removed before the auth user. |
| Cross-account access | `test_site_accounts.py`, `test_cover_letters.py`, `test_autofill_resumes.py`, `test_sent_resumes.py`, `test_tailor_claude.py`, `test_hireloop_mcp.py`, `test_connector_added.py`, `test_notifications.py`, `test_gmail.py` | Each checks another applicant's rows answer 403 or 404. |
| Secrets at rest | `test_site_secrets.py`, `test_site_accounts.py`, `test_gmail.py` | Sealing with `SITE_ACCOUNTS_KEY`, a wrong or missing key, Gmail's Fernet key. |
| Signed links | `test_public_urls.py`, `test_avatar_links.py` | Only the internal Storage prefix is rewritten. |
| SSRF | `test_page_fetch.py`, `test_company_logos.py` | page_fetch: redirects, private addresses, size, type. Logos: a few private hosts, unknown domains. |
| LaTeX | `test_latex_escape.py` | Each special character, `\input`. |
| MCP connector OAuth | `test_connector.py`, `test_hireloop_mcp.py`, `test_connector_added.py` | Only Claude's and ChatGPT's callbacks register, loopback behind a setting, refresh rotation, revoke, personal client refused, registration cap. |
| Model privacy | `scout/` tests, `test_model_sizes.py` | No identity data reaches a model. |
| Extension network and messaging | `extension/test/no-remote.test.js` | Only the worker fetches, no remote code, permission snapshot, no external messaging, popup-only list (source read). |
| Extension presses only through its checked presses | `extension/test/never-submit.test.js`, `test/submit-for-me.test.js` | No Next press; Submit only through `pressSubmit`, Sign In only through `pressSignIn`, once for each site and account, Create Account only through `pressCreateAccount`, Verify only through `pressVerify`. |
| Verification codes from Gmail | `test_gmail_codes.py`, `test_security_slow_text.py`, `extension/test/code-watch.test.js`, `check-code.test.js` | Only a sender that matches the page Chrome reports is typed, a link only from the page's own site or hiring system and opened only by a press, no code or link in the logs, no code in the database, checks capped, nothing read with the switch off or on the live site. |
| Extension server address | `extension/test/job-server.test.js` | https off this computer, no user:password. |
| Extension token | `extension/test/connect-ai.test.js`, `frontend/src/app/(seeker)/settings/ai/mcp-setup.test.ts` | The panel never shows the token and forgets the prompt at sign-out. The panel on top of a website can neither show, make nor revoke it: the service worker refuses that frame. The prompt has Claude edit its config file, never run a command with the token; Claude Desktop's token goes in env, not argv. |
| Frontend redirects | `frontend/src/lib/sign-in-next.test.ts`, `google-oauth.test.ts`, `app-session/hand-over.test.ts` | No open redirect after sign-in, Google state and nonce, the app hand-over's frame and referrer policy. |
| Scraper | `scraper/tests/test_web.py` | Body size cap. |
| Running stack | `selfhost/smoke_test.py` | Happy path only: signup, sign-in, signed-in routes, MCP. No negative checks. |

## Gaps and new tests

How to run them: backend tests with `uv run pytest tests/test_security_*.py`
from `backend/`; the extension's with `node --test test/security.test.js`
from `extension/`; the frontend's with `npm test` from `frontend/`.

### Every route needs an account (Medium)

Gap: nothing walked every route. A new route that forgets
`get_current_account` would ship. Where: `backend/app/main.py`, every router.

New test: `backend/tests/test_security_routes.py`. It walks the app's
routes and fails when a route lacks an account check and is not on the
`PUBLIC` list with a reason. It also checks that every `/applicants/{applicant_id}`
route uses `owned_applicant`, `token_applicant` or `assert_applicant_owns`,
that `/admin/*` and `/company/*` use their guards, that an optional token
never guards a write, that nothing else is served outside FastAPI's routes
but the connector and the docs, and that no CORS policy allows every origin.
It calls every protected route with no token and expects 401. Status: runs
in CI (`.github/workflows/ci.yml`, Backend job).

### Token verification (Medium)

Gap: no test for a wrong issuer, an anon-key audience, `alg: none`, the
HS256 "alg confusion" token, a tampered payload, missing claims, or an
account type in `user_metadata`. Where: `backend/app/security.py`,
`backend/app/deps.py`.

New test: `backend/tests/test_security_tokens.py`. Real ES256 tokens, the
JWKS lookup stood in. Covers `decode_access_token`, `get_current_account`,
`token_applicant`, `get_signed_in_applicant_id` and `get_verified_identity`.
No database. Status: runs in CI (`.github/workflows/ci.yml`, Backend job).

### MCP connector OAuth (Medium)

Gap: PKCE was never tested from the attacker's side, and look-alike redirect
URIs were only tested at registration. Where: `backend/app/connector/oauth.py:66`
and the MCP SDK's `/authorize` and `/token`.

New test: `backend/tests/test_security_connector_oauth.py`. A wrong
`code_verifier`, a code used twice, a code with another redirect URI or
client, the `plain` PKCE method and an unregistered redirect are refused.
`_allowed_redirect` refuses look-alikes of Claude's callback and any loopback
URI but `http://localhost|127.0.0.1:<port>/callback`. Status: runs in CI
(`.github/workflows/ci.yml`, Backend job, which has Postgres).

### SSRF in company logos (Medium, finding)

Gap: redirects into the network, ports, schemes, IPv4-mapped addresses and
icon links to private hosts were untested, and the connection was not pinned
(fixed by #104).
Where: `backend/app/services/company_logos.py:83`, `:151`, `:184`.

New test: `backend/tests/test_security_ssrf.py`, with httpx's MockTransport
and a stand-in DNS. Status: all pass. `test_the_request_goes_to_the_address_that_was_checked`
was the rebinding finding, an `xfail(strict=True)` until #104 pinned the
connection; it is now a plain test.

### Company logo reads could tie up the API (Medium, fixed 2026-12-30)

Gap: each cache miss on the public logo route ran a read of up to
`DEADLINE_S` (20 s) in the default thread pool, with no cap and no sharing,
so a burst of requests for many known domains could hold every thread that
uploads and PDF rendering use. A large robots.txt also took tens of seconds to
parse (`scraper/workit_scraper/polite.py`, fixed the same day).
Where: `backend/app/services/company_logos.py` (`_read_icon`).

Fix: logo reads run in their own pool of `LOGO_READS_AT_ONCE` (4) threads,
requests for one domain share one read, and past `MAX_LOGO_READS_WAITING` (32)
a miss is answered as unreachable with no read. Tests in
`backend/tests/test_company_logos.py`.

### Resume rendering (Low, finding)

Gap: `test_latex_escape.py` checks each character, not attack strings.
Where: `backend/app/services/resume_render/__init__.py:590`, `:613`.

New test: `backend/tests/test_security_latex.py`. Twenty-three TeX payloads
(`\write18`, `^^5c`, `\catcode`, `\directlua`, unbalanced braces, math)
through `escape` and `escape_url`: no control sequence but the escapes' own,
no raw special character, balanced braces. Status: run, passes. The
control-character case was `xfail(strict=True)` (finding 4) until it was
fixed on 2026-12-13.

### Secrets in the repo and the web container (Low)

Gap: nothing checked that `.env` files stay ignored, that templates hold no
values, or that the web container gets no server secret. Where: `.gitignore`,
`*.env.example`, `selfhost/docker-compose.yml`, `frontend/src`.

New tests: `backend/tests/test_security_repo_hygiene.py` (git-ignored `.env`
files, no tracked `.env`, no credential-shaped string in a tracked file,
empty templates, no server secret in the `web` service or a `NEXT_PUBLIC_`
build argument, every published port on 127.0.0.1 or `WEB_BIND`) and
`frontend/src/lib/security-config.test.ts` (no `process.env` read of a server
secret, every `NEXT_PUBLIC_` name on a public list). Status: run, pass.

### Security headers and CORS (Medium, finding)

Gap: no test of the web app's headers. Where: `frontend/next.config.ts`,
`frontend/public/_headers` (cache only).

New test: `frontend/src/lib/security-config.test.ts`: anti-framing headers
(finding 2) and `nosniff`, `Referrer-Policy`, `poweredByHeader: false`
(finding 3). They were `todo` until both were fixed on 2026-12-13. CORS: the API sets none, which is right
(`test_security_routes.py` keeps a wildcard out).

### Extension messaging and the configured server (Low)

Gap: `no-remote.test.js` reads the source; nothing ran the message handler.
Where: `extension/src/background.js:487`, `:640`.

New test: `extension/test/security.test.js`. Loads `background.js` in a
`node:vm` sandbox with a stand-in `chrome`. Another extension's message is
dropped; a page's content script gets no popup-only request; a saved password
is asked for the address Chrome reports, never one in the message, and only
on https; every call goes to the configured server with `credentials: "omit"`;
nothing is fetched without the host permission or for a plain-http remote
address; ids that are not uuids never reach a path. It also checks the
manifest's CSP and that it exposes nothing to pages. Status: run, passes
(16 tests). Needs no jsdom or npm install. A mutation check (dropping the
popup-only check, or taking the password's address from the message) made
four of them fail.

**Finding, fixed 2026-12-16 (Low to Medium):** a `GET /autofill/me` answer
that arrived after sign-out was cached and handed to the page, so the
next page or user on a shared browser profile could get the signed-out
person's profile. Now each sign-out is counted and a late answer is
refused and never cached (`bundle` in `extension/src/background.js`).
Test: "data still on its way when the applicant signs out is never kept".

### Not covered by a new test

- File uploads: size and type are checked by magic bytes and tested in the
  feature tests. The DOCX zip bomb (finding 6) is tested since its fix.
- Path traversal: storage paths are built from uuids; download names go
  through `stored_files.attachment` or `built_resumes.file_name`. No gap
  found.
- Admin accounts and the waitlist (2026-12-25): `tests/test_admin_accounts.py`
  checks that a promoted admin can neither make, revoke nor delete an admin,
  and that no one can touch the main admin. `POST /waitlist` is public and
  capped per address and per network, and needs an emailed confirmation; it answers the same for a known email. Admins
  see counts, never resumes or answers; app health and the reports are the
  main admin's alone.
- Rate limits: `/auth/signup` relies on Turnstile (optional) and GoTrue's own
  limits; the in-process brakes reset on restart (documented in
  `backend/CLAUDE.md`).

## What CI runs

`.github/workflows/ci.yml` runs on every pull request and every push to
`main` (job list and local commands in [ci.md](ci.md)).

- **Tests:** `uv run pytest -n auto` in `backend/` with a pgvector Postgres
  service; Scout's tests through the backend's venv; `uvx pytest` in
  `scraper/`; `npm test` and the browser tests in `extension/`; lint,
  format, typecheck and tests in `frontend/`; the whole self-hosted stack
  with `selfhost/smoke_test.py`.
- **Secrets:** gitleaks on the commits each pull request or push adds. It
  fails the run.
- **Python dependencies:** `pip-audit` against the backend's lockfile (the
  API image's packages). Required on `main`.
- **Node dependencies:** `npm audit --omit=dev --audit-level=high` in
  `frontend/` and `extension/`, required on `main`, and every package in
  `desktop/`, which only reports.
- **Infra config:** `trivy config` on `infra/aws` and `infra/gcp`, plus
  `terraform fmt` and `validate`. Trivy is required on `main`.
- **Extension:** the store zip builds in CI (`scripts/package.mjs`), which
  refuses remote code.

Not yet: GitHub CodeQL, Trivy on the built `api` and `web` images and on
`selfhost/`, a full-history gitleaks scan on a schedule, and base images
pinned by digest.
