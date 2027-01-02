# CLAUDE.md

Repo-wide rules for HireLoop, always loaded. Each code folder (`backend/`,
`frontend/`, `scout/`, `scraper/`) has its own `CLAUDE.md` that loads on top of
this one when you touch a file in it. Read it before you write code there. A
rule lives at the deepest level that fully contains it, with a pointer above
it, never a copy.

## What HireLoop is

HireLoop is an open-source job search app. Most people run it on their own
machine or server: locally, or with Docker Compose
(`selfhost/docker-compose.yml`), which includes a self-hosted Supabase
(Postgres, auth, storage). The same code also runs one shared live site
(`HIRELOOP_HOSTED=true`, set by the deploy files in `infra/*/host/`). The
live site has no Local AI: AI there comes from each user's own Claude over
MCP or their own Anthropic or OpenAI API key (`docs/ai-models.md`).

Its parts: the Jobs page (postings from the last two weeks, scraped from
company job boards, plus Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public lists), a resume
builder with AI tailoring, stored resumes and cover letters, an applications
tracker, auto-apply through HireLoop's own Chrome extension, Gmail
notifications from each user's own Gmail, and a Claude connection through
HireLoop's MCP server, the user's own Anthropic or OpenAI key for drafted
answers, and Ollama as the built-in local model option (not on the live
site). The stack's `jobs` service scrapes postings at start-up and on a
timer; a GitHub Actions workflow refreshes the repo's job postings snapshot
every 6 hours, which fills a fresh stack's Jobs page (`scraper/CLAUDE.md`).

HireLoop is built on the MIT-licensed code of WorkIt. Keep WorkIt's
copyright line in `LICENSE` and the short thank-you in `README.md` (no link to
WorkIt's repo, the user's call, 2026-12-13).

## Before you start

1. Read the newest files in `docs/sessions/`. They say what was done, what was
   decided and what is still open.
2. Read the `CLAUDE.md` of the folder you will change.
3. Before you finish, add a dated session note to `docs/sessions/`
   (`YYYY-MM-DD-short-topic.md`: what changed, decisions and why, what is
   left, how to pick up).

## Clean-room rule

Only WorkIt's MIT code is in this repo. WorkIt's browser extension
(`autofiller_extension/`), desktop app (`apply-agent/`) and private
`fill-engine` are under other licenses. **Never fetch, open or read them**,
from upstream or from its git history, and never give them to a tool.
HireLoop's `extension/` and its auto-apply code are original work.

WorkIt replaced its MIT license with a proprietary one on 2026-12-22 (upstream
commit `8f81502`). It bars copying the code and giving it to an AI tool. So
the whole upstream repo is now off limits, not only the parts above: **never
fetch, open, read or copy any of its code or docs**. The copy here was taken
on 2026-12-10, under MIT, and stays under MIT.

HireLoop's copy of WorkIt is frozen at its 2026-12-10 snapshot and evolves on
its own. Never pull in, merge or sync updates from upstream WorkIt
(`workitjobs/workit`). Changing the WorkIt-derived code already here is fine;
keep its credit.

HireLoop never calls WorkIt's servers and never sends them data. A new
outbound call needs an off switch and a line in `selfhost/NO-PHONE-HOME.md`.

## Layout

Each part has its own manifest, lockfile and toolchain. The repo root holds no
Python tooling.

- `backend/`: the Python API (FastAPI, SQLAlchemy, Alembic). It owns the
  database. Run it with `uv run ...` from inside `backend/`.
- `frontend/`: the Next.js app. `npm install` runs here, never at the root.
  `src/shared-ui/` holds the UI pieces the app's screens share.
- `scout/`: the job assistant and LLM layer, a plain Python package the API
  installs. No database, no HTTP. Model options are in `scout/CLAUDE.md`
  ("Which model, where").
- `scraper/`: the job-board scraper. Standard library only; it never touches
  the database. Run it with `python3 -m workit_scraper`; tests with
  `uvx pytest`.
- `extension/`: HireLoop's Manifest V3 Chrome extension. It fills job
  applications from the user's own HireLoop data for the user to review in
  Chrome's own side panel, or, when the user picks it in Settings (Raymond
  asked for this, 2026-12-18), in the same panel framed over the page's right
  edge, which folds to a small icon (`src/content/page-panel.js`). Nothing
  else is drawn over the page,
  with one narrow exception the user approved: after a fill, each written
  question's empty box gets a small **Autofill with HireLoop AI** button in
  its top right corner, and a note under it. One real press drafts that one
  answer into the box for the user to edit (`GET /autofill/ai` picks the
  writer). The other exception is the **Application Submitted** pop-up: as soon as
  the page confirms a submit, it opens over the page until the person closes
  it or the tab closes, and says whether the server recorded it (Raymond asked
  for it, 2026-12-30, and for it at once, 2026-12-31; `saySubmitted` in
  `background.js`). Keep its shadow root closed: its words would otherwise read
  as the page's own confirmation. A box with text never gets one, nor do cover letter fields or
  questions that check for a bot. With **Answer Written Questions
  Automatically** (Settings, on by default, Raymond's call, 2026-12-26) Fill
  also drafts every empty one by itself, except a follow-up ("If yes, ..."); off, nothing is drafted until the
  press. A form holding an answer HireLoop AI wrote is never submitted for the
  user (`holdsWritten`), unless they allowed
  **Auto Apply** (Settings > Auto Apply; off until they agree to what it does,
  asked once; Raymond's call, 2026-12-30, which replaced Submit Without Review).
  Without the permission the server gives the extension no job
  (`pipeline.next_application`) and no submit (`auto_apply_settings.for_extension`).
  With it and Submit for me, in Auto Apply's own tabs, read fresh
  each time, it sends answers HireLoop AI wrote (never one with a `[blank]`
  left, a link, an email address, a phone number or 12 words in a row copied
  from the page: `holdsOdd`), presses a Workday step's Save and Continue once (`pressNext`) and
  Workday's Submit, and presses Next once on Oracle's email step, never on its later steps (Raymond's call, 2027-01-01). A CAPTCHA, a code box, a password box, a field with no
  known answer or the person typing still stops it. The buttons and tracking have no off setting
  (Raymond's call, 2026-12-27). Otherwise it
  never presses Next. On SmartRecruiters' own form it presses an experience or
  education entry's Add and Save, which only keep the entry on the page
  (`src/content/smartrecruiters.js`). It presses Sign In once
  for each site and saved account until that site lets it in, in any tab where
  the person pressed Fill or Auto Apply opened the job, under the same
  setting and guards as Create Account (Raymond's calls, 2026-12-27 and
  2026-12-30; `pressSignIn`). That setting is the panel's **Create Accounts and Sign In for Me** (on by
  default, kept by the server), for pages the person fills; Auto Apply's own tabs
  always create accounts and sign in (`choicesFor`; Raymond's call, 2026-12-30). It presses Create Account only on a form it
  filled from the account saved on the server, every required box filled, no
  CAPTCHA or code box, one button, once for each saved account, not while the person is typing there, the setting read fresh. It presses Submit only
  for Auto Apply's Submit for me (Settings > Auto Apply, on by default): a
  queued job's one-page form, filled with nothing left, one final Submit,
  no CAPTCHA or account form (`src/content/submit.js`;
  `extension/test/never-submit.test.js` enforces it). It ticks terms,
  privacy-policy, data-processing and required agreement boxes, and consent to
  messages about the application, on account pages too, unless Tick Agreement
  Boxes for Me is off; never marketing, a promise about using AI or a box that states a fact about the
  user or sets the job's conditions (`statesFact` in `submit.js`; Raymond's calls, 2026-12-25 and 2026-12-27). It presses
  I Agree on a site's own privacy or terms notice, never on anything else
  (`noticeButton`; Raymond's call, 2026-12-27). It fills an emailed
  verification code only while **Fill Verification Codes From Gmail** is on
  (the website's Settings > Auto Apply, off by default, on the live site too;
  Raymond's call, 2026-12-28). The server reads Gmail for a code at three
  times only: (1) after HireLoop filled a Create Account form (same tab and
  hostname, within 15 minutes, while the page shows a code box, every 5 seconds
  for at most 2 minutes, one code for each sign-up); (2) the same way after HireLoop
  filled Oracle's email step (one code for each step; Raymond's call, 2027-01-01);
  (3) once for each press of
  the envelope in the panel's top bar. It types only a code whose email matches
  the page (on an `oraclecloud.com` page also an email from the company of the
  tracked application whose posting link has that host and, where both name one,
  that `/sites/<site>/`, and only when those applications name one company;
  the sender must show the company, never the subject alone: `page_jobs` and
  `_from_company` in `gmail_codes.py`), and none by itself while two tabs signed up on one hiring system
  within 15 minutes (`sharedSystem` in `background.js`: they send from one
  address, so the codes could cross). For the envelope, the panel can also show a code from another hiring
  system or a company on the tracker, to copy. When no code matched, the envelope
  can show a verification link the page's own site emailed (`link_for` in
  `gmail_codes.py`, checked again by `linkFor` in `background.js`): its sender, its
  host and a button. Only the person's press opens it, never HireLoop, and the
  server never fetches it. It presses Verify in Auto
  Apply's own tabs, once for each tab and site, with Submit for me on, on a form that asks for nothing but the code
  (`pressVerify`). On Oracle's code step it also presses it in a tab where the
  person pressed Fill, after the wait or the envelope typed the code, once for
  each tab and site, only while **Create Accounts and Sign In for Me** allows it;
  Keep me signed in is left alone (Raymond's call, 2027-01-01). Elsewhere the envelope presses nothing. With the switch off
  the extension neither waits nor asks for a code; where the server does not
  offer the switch, the envelope is hidden (`gmail_codes` in `/autofill/me`).
  Never store or log a code or an emailed link, nor save a code as an answer (`isCodeBox` in
  `src/content/code.js`; `docs/email_tracker.md`, "Verification codes"). It
  never touches a CAPTCHA, and talks only to the server the user connected to:
  the live site by default, or their own, set in the panel's Settings (Raymond's call, 2026-12-26).
  `extension/README.md`.
- `android/`: the Android app (Kotlin, Jetpack Compose). Four tabs: Swipe,
  the main screen (swipe right on a match to queue it for auto apply, left to
  skip it), Auto Apply (the Auto Apply and Submit for Me switches and the statistics on the
  applications), and Documents and Profile, the website's own pages in an
  in-app view, with Sign out over Profile. It never fills or
  submits an application itself: the extension fills the queue, and submits
  under Submit for me or leaves it to a real person. `android/CLAUDE.md`.
- `desktop/`: the Mac, Windows and Linux app (Electron, TypeScript): the
  website filling its own window, identical to it, plus a tray icon,
  notifications and Open at Login. Built and tested on all three systems in
  CI. It never fills or submits an application. `desktop/CLAUDE.md`.
- `ios/`: the iOS app (SwiftUI), the Android app's twin, with the same four
  tabs: Swipe, Auto Apply, Documents and Profile. Its logic is the
  `HireLoopCore` Swift package. `ios/CLAUDE.md`.
- `shared/`: the lists the website and the apps share, and the script that
  copies them into each part (`node shared/sync.mjs`). `docs/app-parity.md`.
- `selfhost/`: the Compose stack, Dockerfiles and self-hosted Supabase.
  `selfhost/README.md`.
- `infra/aws/` and `infra/gcp/`: Terraform to run your own instance of that
  stack on one VM in your own AWS account or Google Cloud project, and the host files a deploy uses
  (`infra/aws/README.md`, `infra/gcp/README.md`). Deploy workflows run on a
  green CI run for `main` only once that cloud's variables are set, and skip a
  commit when a newer one is on its way (`docs/ci.md`, "Skipped deploys"); no
  workflow applies Terraform. The deploys run only in `RLinV1/HireLoop` and
  set `HIRELOOP_HOSTED=true` (the live site); a fork that deploys its own
  instance changes both.
- `docs/`: design notes that span the repo (below).

## Keep the apps in sync with the website

The website is the main app. Android, iPhone, Windows and Mac follow it, by
the standard in `docs/app-parity.md`.

- **After every change to `frontend/`, or to an API route the apps call, run
  the `port-sync` agent (`.claude/agents/port-sync.md`) before you open the
  pull request.** It checks each app and updates the ones that fall behind.
  Put its result, one line per app, in the pull request. Raymond asked for
  this (2026-12-24) because website fixes were not reaching the apps.
- **Swipe is the default screen on Android and iPhone only.** On the website
  and the Windows and Mac apps it is experimental: off until the user turns it
  on in Settings > Experimental Features.
- **The Windows and Mac app looks identical to the website.** It adds only the
  window, menu, tray icon, notifications and connecting to a server.

## The database

Postgres, reached only by the backend through SQLAlchemy. The Next.js app has
no ORM, connection string or schema: a query a React component needs belongs
in an API endpoint.

**Alembic is the single source of truth for the schema.** Every schema change
is a migration. Never change the schema through Supabase Studio or `psql`.

**Never run `uv run alembic upgrade head`**, `downgrade`, `stamp` or anything
else that writes to a database. Write the migration, check it offline with
`--sql`, and tell the user. The Compose stack's `migrate` service applies
migrations when the user starts the stack. A migration file must be committed
in the same change as the code that needs it. `backend/alembic/CLAUDE.md` has
the rest.

## Auth

The stack's auth service (Supabase GoTrue) issues session tokens; the Python
API authorizes every request. The Next server forwards the access token as a
Bearer header, and FastAPI verifies it. Signup goes through FastAPI so the
account type lands in `app_metadata`. Authorization lives in Python
(SQLAlchemy bypasses RLS), so every new table's migration enables RLS with no
policies, as a deny-all backstop. The **anon** key may reach `frontend/`; the
**service-role** key and every connection string stay in `backend/`.

Before you change sign-in, read `backend/CLAUDE.md` (Auth) and
`frontend/docs/auth.md`. To test a page behind sign-in, create an account on
your own local stack.

## Commands

The root `package.json` forwards `frontend/` scripts
(`npm --prefix frontend run <script>`), so `npm run dev` works from the root.
A new script in `frontend/package.json` needs its forwarding line at the root
too. Backend commands run through `uv run` inside `backend/`
(`backend/CLAUDE.md`). The whole stack:

```bash
./selfhost/supabase/generate-keys.sh
docker compose -f selfhost/docker-compose.yml up -d --build --wait
```

## Cross-platform

People run HireLoop on macOS, Windows and Linux.

- Every npm script is a single binary call. Anything with more steps becomes a
  Node script under `frontend/scripts/`. Shell syntax (`rm -rf`, `&&`, `$(...)`,
  `cd`) breaks on Windows.
- Line endings are LF (`.gitattributes`); only `.bat`, `.cmd` and `.ps1` use
  CRLF.
- Build paths with `node:path`, never by joining strings with `/`.

## OpenSpec: one change per pull request

Every pull request, fix or feature, carries one OpenSpec change, so each one
has written documentation (`openspec/README.md` has the commands).

1. Start: `openspec new change <kebab-name>` (or the `openspec-propose`
   skill). Write `proposal.md` and `tasks.md`; add `design.md` only when the
   how is not obvious.
2. Specs: when user-visible behavior changes, add a delta under
   `specs/<capability>/spec.md` (ADDED, MODIFIED or REMOVED requirements with
   WHEN/THEN scenarios). Reuse an existing capability (`openspec list
--specs`) before making a new one. A pure refactor, tooling or docs change
   sets `skip_specs: true` in the change's `.openspec.yaml` instead.
3. Build it, ticking `tasks.md` as you go. A request to fix or build
   something covers planning and building: don't stop after the proposal to
   wait for a second go-ahead, as the `openspec-propose` skill would.
4. Archive in the same pull request, as its last commit:
   `openspec archive <name> --yes`. This merges the deltas into
   `openspec/specs/` and moves the change to `changes/archive/`. A change
   left unarchived when its pull request merges would sit in `changes/` forever.
5. CI (`.github/workflows/openspec.yml`) runs `openspec validate --all
--strict`; fix what it reports.

OpenSpec collects anonymous usage stats unless `OPENSPEC_TELEMETRY=0` or
`openspec config set telemetry.enabled false`; turn it off. It is a developer
tool only and never runs inside the HireLoop stack.

## Documentation

**Every code change updates the nearest `CLAUDE.md`, or the doc it points to,
in the same change**: a new command, a changed rule, a decision made or
reversed, an open item closed. Record the rule a folder follows, never a list
of its files. When you learn something the hard way, write it into the nearest
`CLAUDE.md` with the failure it prevents.

- `CLAUDE.md`: guidance for coding agents and developers: rules, invariants,
  reasons, what is still open.
- `README.md`: short, for people who run HireLoop.
- `CONTRIBUTING.md`: for people who change HireLoop: set-up and test
  commands per part, and pointers to the rules here. It links, never copies.
- `frontend/docs/`, `scraper/docs/`: each part's longer prose, linked from its
  `CLAUDE.md`.
- `docs/architecture.md`: how the parts fit together. Start here if you are
  new.
- `docs/app-parity.md`: the standard that keeps the phone and desktop apps
  in sync with the website.
- `docs/job-pipeline.md`, `docs/search.md`: how postings are scraped, stored,
  searched and filtered.
- `docs/resume.md`, `job_posting.md`, `avatar.md`, `auth.md`: schema and auth
  design notes. Alembic stays the source of truth for the schema.
- `docs/bank_by_resume.md`, `custom_sections.md`, `tailor_resume.md`,
  `cut_to_one_page.md`, `live_page.md`, `sent_resume.md`, `cover_letters.md`:
  the experience bank, the resume builder and what each application sent.
  Read the matching one before you change that feature.
- `docs/ats_score.md`: the ATS score of a resume for a job posting, its
  rules, its optional model pass and how to pick a local model.
- `docs/extension-resume.md`: which resume the extension attaches, the
  panel's resume switch and its ATS score for the open page.
- `docs/connections.md`: possible connections for a job (posting contacts,
  people searches the user opens, the drafted note) and why HireLoop never
  reads LinkedIn.
- `docs/claude-mcp.md`: the MCP server the user's own Claude connects to.
- `docs/security-audit.md`: what the security tests cover, open findings
  and what CI scans. `docs/audit-2026-12-13.md`: the 2026-12-13 codebase
  audit and what was fixed.
- `docs/ai-models.md`: Settings > AI Models: the local model picker, the
  shared model setting every AI feature reads, the user's own API key and the
  live site (`HIRELOOP_HOSTED`).
- `docs/gmail-notifications.md`: notification emails from each user's own
  Gmail.
- `docs/google-calendar.md`: the HireLoop calendar in each user's own Google
  account, what goes on it and its setup.
- `docs/email_tracker.md`: application stages, events and the planned Gmail
  reading.
- `docs/releases.md`: version numbers, the changelog and GitHub Releases.
- `docs/observability.md`: request metrics, the optional Grafana stack for
  self-hosters and the live site's Google Cloud monitoring.
- `docs/ci.md`: every CI check, including the Compose stack job that builds
  the images, starts the stack and runs `selfhost/smoke_test.py` and the
  extension end to end, and how to run each one locally.
- `infra/aws/README.md`, `infra/gcp/README.md`: running your own HireLoop
  on AWS or Google Cloud (Terraform, CI, deploys).
- `docs/adr/`: architecture decision records. `GLOSSARY.md`: the app's terms.
- `docs/sessions/`: one note per working session.
- `openspec/specs/`: how each feature behaves today; `openspec/changes/`:
  the change each pull request makes (above).

## Conventions

- One pull request per change, each with its own OpenSpec change (above).
  Branch off `main` and open a pull request to `main`.
- **Never merge a pull request or turn on auto-merge unless Raymond asks for that
  pull request** (Raymond's call, 2026-12-30): a merge goes to the live site. Open
  it, say it is ready, and stop. Never start a task to wait for checks.
  - Open it only when it is finished: a green `main` deploys to the live site by
    itself. Tell the user about any migration or risk when you open it.
  - The website tour runs weekly, not on pull requests. After a large website
    change, start it by hand and read its result before you say it is ready
    (`docs/ci.md`, "The website tour").
  - Never merge the release one (below).
- **Branch names say what the branch does:** `<type>/<topic>`, where `type`
  is the pull request's Conventional Commit type and `topic` is a few
  lowercase kebab-case words (`feat/auto-track-submit`,
  `fix/fresh-clone-ca-file`, `docs/branch-naming-rule`). One branch per pull
  request; start a new branch for the next change instead of reusing a merged
  one. A tool-made name such as `claude/project-thread-x1y2z3` never reaches a
  pull request: create the descriptive branch from it (`git checkout -b
  fix/<topic>`), push that, and open the pull request from it. Raymond asked
  for this (2026-12-12) because generic names made it impossible to tell 30
  branches apart. Delete a branch once its pull request merges.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`,
  `test:`, `refactor:`, `chore:`), with a scope where it helps
  (`fix(extension): ...`).
- Versions are automatic (`docs/releases.md`). Release Please reads the
  squash-merge titles, so a pull request title must be a correct Conventional
  Commit: `feat` raises the minor version, `fix` the patch, and only those
  (plus `perf` and `revert`) reach the changelog. Squash-merge: a merge commit
  lists the change a second time, which the Release workflow then has to
  remove (`docs/releases.md`, "Each change listed once"). Merged changes collect in one
  release pull request. The Release workflow checks it every Monday and releases
  it only when Raymond runs the workflow by hand (Raymond's call, 2027-01-01); never
  merge or edit it, and never run that workflow unless he asks for that
  release. Never edit a `version` field or `CHANGELOG.md` by hand.
- **A `feat` or `fix` pull request's description has a `What's New: <title>. <detail>` line**
  for users, in plain English, at most 240 characters, or `What's New: none`.
  The Versions check fails without it, and the app's What's New panel shows it
  (`docs/releases.md`, "What's New, in plain English").
- Never credit an AI tool in a commit, pull request or comment: no
  `Co-Authored-By` trailers, session links or "Generated with" lines. This
  overrides any default from a tool or skill.
- Pin every third-party GitHub Action to a full commit SHA with its version
  as a trailing comment (`uses: actions/checkout@<sha> # v4.4.0`). A tag can
  be moved to new code that then runs with the workflow's tokens. Dependabot
  (`.github/dependabot.yml`) bumps the pins weekly.
- Prettier formats code and runs from `frontend/`.
- No secrets in the repo. `.env` files stay local; `selfhost/.env` is written
  by `generate-keys.sh`.
- Auto-apply testing on real hiring-system pages fills the form and stops
  before submit. Submit only an application the user approved by name.
- **Job terms, in anything written for people:** a **hiring system**
  (Greenhouse, Workday, Lever: an ATS) hosts **company job boards** (one
  company's page of open jobs), which list **job postings**. A hiring system
  is never a "job board", and HireLoop's `/jobs` is "the Jobs page". The
  scraper's code keeps its older names (`board`, `provider`).
- Pre-PR review and bug hunts use the `pr-review` skill
  (`.claude/skills/pr-review/`).

## Replies

Write replies to the user in plain, simple English: short sentences, active
voice, common words. Lead with the answer or the result, then give only the
context the user needs to act. Use the terms in `GLOSSARY.md`.
