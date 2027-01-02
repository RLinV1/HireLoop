# CI: what each check covers

`.github/workflows/ci.yml` runs on every pull request and every push to
`main`. The Deploy workflows start only when it is green on `main`. Each job
runs the commands its folder's `CLAUDE.md` documents, so a red job means the
same command fails on a laptop too. This page lists the jobs and how to run
each one yourself.

| Job | What it checks | Run it yourself |
| --- | --- | --- |
| Backend | ruff, one Alembic head, every API test on a real Postgres with pgvector, resume PDFs through Tectonic | `backend/CLAUDE.md`, Tests |
| Scout | ruff, Scout's tests | `cd backend && uv run ruff check ../scout && uv run pytest ../scout/tests` |
| Scraper | ruff, tests, and that `python3 -m workit_scraper` starts with nothing installed | `cd scraper && uvx ruff check . && uvx pytest && python3 -m workit_scraper --help` |
| Extension | the syntax check, unit tests, the store zip, and the browser tests in a real headless Chrome against a stand-in API | `cd extension && npm run lint && npm test && npm run package && CHROME_PATH=... npm run test:browser` |
| Frontend | App parity (copies match `shared/`), ESLint, Prettier, TypeScript, unit tests | `node shared/sync.mjs --check`, then `cd frontend && npm run lint && npm run format:check && npm run typecheck && npm test` |
| Android | the app's `core` unit tests, a debug APK, kept as the run's artifact, and a release build checked to be one Android can't debug, signed and kept as an artifact on `main` once the key is in the secrets (`.github/workflows/android.yml`, only when `android/` changes) | `android/CLAUDE.md` |
| Compose stack | both Docker images build, the whole stack starts and is healthy, the smoke test, the extension end to end | below |
| Terraform | `fmt` and `validate` for `infra/` | `terraform fmt -check -recursive infra`, then in each of `infra/aws`, `infra/aws/bootstrap`, `infra/gcp` and `infra/gcp/bootstrap`: `terraform init -backend=false && terraform validate` |
| Secrets, audits, Trivy | gitleaks (blocks); dependency audits (`frontend` and `extension` without dev tools, `desktop` with them, since Electron and electron-builder are what its installers are built from; Python) and the Terraform config scan (required on `main`, except `desktop`'s audit; see "Skipping one advisory for a while") | the comments in `ci.yml` |

## Other workflows

| Workflow | When | What it does |
| --- | --- | --- |
| OpenSpec (`openspec.yml`) | every pull request and push to `main` | `openspec validate --all --strict` |
| Versions (`versions.yml`) | every pull request and push to `main` | `check-version.mjs`, the release scripts' tests, and on pull requests a feature's `What's New:` line (`docs/releases.md`) |
| Extension in Chromium (`extension-browser.yml`) | when `extension/**` or `frontend/src/lib/autofill-extension.ts` changes | Auto Apply's queue in a real Chromium (`npm run test:queue`) |
| Desktop app (`desktop.yml`) | when `desktop/**` changes | on macOS, Windows and Linux runners: the type check, unit tests, the built app's end-to-end tests against a stand-in API, the unsigned packages, a start of the packaged app; the Mac, Windows and Linux (AppImage, .deb) packages kept as artifacts, and on Linux the installed .deb started with a keyring (`desktop/CLAUDE.md`) |
| Desktop app against the Compose stack (`desktop-stack.yml`) | when `desktop/**`, the seed, the auth, session or auto apply backend files, or the Compose file change | the desktop app's end-to-end tests against the Compose stack with seeded postings and a throwaway account (`desktop/CLAUDE.md`, Tests) |
| Android app on an emulator (`android-emulator.yml`) | when `android/**`, the auth, session or auto apply backend files, or the Compose file change | the app's instrumented tests on an Android 14 emulator against the Compose stack with seeded postings and throwaway accounts (`android/CLAUDE.md`, Emulator tests) |
| iOS app (`ios.yml`) | when `ios/**` changes | HireLoopCore's unit tests, the app's UI tests on an iPhone simulator against a stand-in API, and an unsigned `.ipa` kept as the run's artifact, on a macOS runner (`ios/CLAUDE.md`) |
| Website tour (`website-tour.yml`) | Mondays at 09:00 UTC, before the weekly release checks, and by hand | every page of the built website in a real Chromium against the Compose stack, and the 80% floor below ("The website tour") |
| Demo film (`demo-film.yml`) | a branch that changes `extension/test/browser/film/`, and by hand | films the real website and extension on made-up data, renders the demo page video and keeps it as the `film-web` artifact (`frontend/docs/demo-film.md`) |
| Gmail notices in Mailpit (`gmail-mailpit.yml`) | when the Gmail, Auto Apply or config backend files change | sends Auto Apply's emails to a local Mailpit and reads them back |
| Infra plan (`infra.yml`) | pull requests that change `infra/aws/**` | `terraform plan` as a pull request comment; skipped until `AWS_PLAN_ROLE_ARN` is set, and for forks |
| Auto-merge (`auto-merge.yml`) | when Raymond opens a pull request to `main`, or marks a draft ready | turns on squash auto-merge ("Auto-merge" below) |
| Scrape jobs (`scrape-jobs.yml`) | every 6 hours | publishes the job postings snapshot to the `job-postings` branch. Runs under `bash` with pipefail, so a script piped into `tee` still fails its step, and keeps no git credentials on disk (the repository is public; only the publish step holds a token) |
| Release (`release.yml`) | each push to `main`, weekly (checks only), and by hand (releases) | the release pull request and GitHub Release, with the extension zip and the unsigned desktop installers for Mac, Windows and Linux attached (`docs/releases.md`) |
| Deploy, Deploy (Google Cloud) | a green CI run on `main`, only in `RLinV1/HireLoop` | the live site (`infra/aws/README.md`, `infra/gcp/README.md`) |

## Test coverage: at least 80%

Each part's tests fail when they run less than 80% of its lines. Files no test
loads count as 0%.

| Part | Lines run, 2026-12-25 | Where the floor is set | Run it yourself |
| --- | --- | --- | --- |
| Backend (its one-off scripts included) | 86% | `backend/pyproject.toml`, `[tool.coverage.report]` | `uv run pytest -n auto --cov` |
| Scout | 97% | the same | `uv run pytest ../scout/tests --cov=workit_scout` |
| Scraper | 94% | `ci.yml` | `uvx --with pytest-cov pytest --cov=workit_scraper --cov-fail-under=80` |
| Extension (unit tests alone) | 88% | `extension/.c8rc.json` | `npm run test:coverage` |
| Desktop (unit and end to end) | 93% | `desktop/scripts/coverage.mjs` | `npm run test:coverage` |
| Website (browser and server code) | 81% | `LOWEST` in `frontend/e2e/run.mjs` | the weekly workflow; `npm run test:coverage` needs the stack |
| Android `core` | above 80% | `android/core/build.gradle.kts` | `./gradlew :core:jacocoTestCoverageVerification` |
| iOS `HireLoopCore` | 87% | `ios.yml` | `swift test --enable-code-coverage` |

- The phone apps' screens are not in these numbers: only `core` and
  `HireLoopCore` are measured. The screens run in the emulator and simulator
  tests.
- Python measures with `core = "sysmon"`. The default tracer slowed
  `test_a_hostile_file_finishes_fast` past its 5 second limit.
- A slow extension test that mostly waits on timers belongs in a
  `describe(..., { concurrency: 8 })`, as in `workday.test.js`. One after
  another, those tests alone took over 10 minutes of every pull request.
- A test that runs an extension file from its text goes through `runFile` or
  `compileFile` (`extension/test/helpers.js`), which name the file. Run with
  `eval` or `new Function`, its lines count as never run: `background.js` read
  0% that way and is 92%.
- A test waits for the result it checks, never for a fixed time (`until` in
  `extension/test/security.test.js`). A 20 ms wait was too short on a slow
  runner on 2026-12-27: CI on `main` failed and held back a deploy. Keep a
  fixed wait only to check that nothing happened.
- A test that something stops waiting early counts the time the code asked to wait
  (`W.waited` in `workday.test.js`), never the clock. A 2.5 second limit failed a
  documentation-only pull request on a slow runner on 2026-12-30.

## The website tour

It takes about 30 minutes, so it runs weekly and not on pull requests
(Raymond's call, 2026-12-27). A page that breaks can go unseen until Monday:
after a large website change, start it by hand with
`gh workflow run website-tour.yml --ref <branch>`.

`website-tour.yml` starts the Compose stack without its website, seeds job
postings, makes two throwaway admins, builds the website with source maps
(`HIRELOOP_COVERAGE=1`) and runs `npm run test:coverage`
(`frontend/e2e/run.mjs`). Every test signs up its own account.

- `tour.spec.mjs` opens every page and presses each control three times over,
  in three orders (`explore.mjs`). It fails on a page error or a 5xx answer.
  `phone.spec.mjs` does it at phone size.
- `flows.spec.mjs` and `account.spec.mjs` do whole jobs and check the result:
  setup, sign-up, a password reset by email, tailoring, Fit to One Page.
- `down.spec.mjs` uses two more copies of the site whose API refuses every
  save, or every read (`failing.mjs`), and checks no page breaks.
- `model.mjs` stands in for the AI model. Its tailoring answer rewords the
  real bullets: an answer with made-up ids is dropped by the API, and the
  suggestions panel then has nothing to show.

What the number holds, so nobody reads more into it:

- It is a line count of `src/` only, unit tests included. A run line was run,
  not proved right; the scenarios are what check results.
- Left out (`report-options.mjs`): the hidden business side, the design kit,
  `dev/`, and features behind a constant set to false (Inbox, Pricing, Scout's
  chat). Turning one on means taking it out of that list.
- Not reached: Google and LinkedIn sign-in, Gmail, a saved AI key and the
  local model download, which need a real outside service.
- Chrome drops its counts at each page load, so `fixtures.mjs` saves them
  before every `goto` and `reload`. Public pages are drawn at build time, so
  `run.mjs` asks the running site to draw them again.

A new page goes in `frontend/e2e/pages.mjs`. A failed run keeps screenshots
and a trace in its `website-tour` artifact; `coverage/pressed.txt` there lists
what was pressed.

## Skipped deploys

A deploy starts after each green CI run on `main`, then stops at once when a
newer CI run on `main` has passed, is running or is waiting. That newer commit
includes this one and deploys itself. A newer run that already failed or was
cancelled does not count. The `newest` job in both deploy workflows does this.

- It compares CI runs, not commits. A release commit the Release workflow merges starts no CI, so
  comparing with the tip of `main` would skip a deploy that nothing replaces.
- If the newer run fails after this deploy was skipped, nothing deploys until
  the next green run. To deploy sooner, press **Run workflow** with the commit
  you want. A run started by hand is never skipped.
- Merges that never pause for longer than CI takes hold the deploy back until
  they do.

## Auto-merge

`auto-merge.yml` turns on squash auto-merge for each pull request Raymond (`RLinV1`)
opens from a branch of this repo, so it merges once the required checks pass, and the
green `main` then deploys. It skips everyone else's pull requests, forks, drafts and
the release pull request, which GitHub's bot opens. To hold one back, open it as a
draft or press **Disable auto-merge** on its page.

It needs the repo secret `AUTO_MERGE_TOKEN`; without it the workflow only leaves a
notice. That is a fine-grained personal access token for this repo alone, with
**Contents** and **Pull requests** set to read and write. The workflow's own
`GITHUB_TOKEN` will not do: a merge made with it starts no other workflow, so CI would
not run on `main` and nothing would deploy. GitHub may refuse the token for a pull
request that changes `.github/workflows/`; turn auto-merge on by hand there. When the
token expires the job fails: make a new one and replace the secret.

## Required checks

`main` takes a merge only when these pass, for everyone (the `Main checks`
ruleset in Settings > Rules, 2026-12-18): every job in `ci.yml`, `validate`
(OpenSpec) and `check` (Versions). Before that, a pull request could merge
while CI was red or still running, as #196 did.

- **Renaming a required job blocks every merge** until the ruleset has the new
  name. Add a new `ci.yml` job to the ruleset too, or it blocks nothing.
- **Never require a workflow that runs only for some paths** (Android, Desktop, iOS,
  Extension in Chromium, Gmail, Infra plan): on other pull requests it never
  reports, and they wait forever.
- The release pull request gets its results from the Release workflow
  (`docs/releases.md`, "One-time setup on GitHub").

## The release pull request

Release Please updates the release pull request on every push to `main`. It
changes `desktop/` and `extension/` version numbers, so Desktop app, Desktop
app against the Compose stack and Extension in Chromium start on it too, and
GitHub holds each run for approval. Their jobs skip on `release-please--*`
branches (`if: ${{ !startsWith(github.head_ref, 'release-please--') }}`):
a version raise needs no desktop or extension build, and none of them is a
required check. On the weekly run and before a release, `run-release-checks.mjs` approves
the held runs of these three on the release commit too, without waiting for
them, so they end as skipped. Left unapproved, they ended as failures with no
jobs once the pull request merged (34 of the 40 Desktop app runs before
2026-12-30 were such held runs). The older head commits' runs stay as
"action required"; nothing reads them.

A new workflow that starts for `desktop/**`, `extension/**`, `frontend/**`,
the root `package.json` or `CHANGELOG.md` also starts on the release pull
request: give its jobs the same `if`, and add it to `SKIPPED` in
`run-release-checks.mjs`.

## Dependabot

`.github/dependabot.yml` opens weekly `chore` pull requests for the action
pins, the base images in `selfhost/*.Dockerfile`, the images in the Compose
files (`selfhost/`, `infra/aws/host/`, `infra/gcp/host/`) and the Terraform
providers (`infra/aws`, `infra/gcp` and their `bootstrap`). It has no npm
entries: GitHub's npm security updates still open on their own. One for
`desktop/` fails `npm ci` when it moves a package that `overrides` in
`desktop/package.json` pins to another range (minimatch, 2026-12-30): close
it and raise the override instead. An `ignore` list can only hang on an npm
entry, and adding one would also open version updates for every package.

It never moves the API image to a new Python version (`ignore` in the `docker`
entry): `backend/pyproject.toml` and `scout/pyproject.toml` pin 3.12, so an
image on another version cannot build. Move all of them together by hand:
both `requires-python` lines, the backend's lockfile, `selfhost/api.Dockerfile`
(`FROM` and `UV_PYTHON`) and the workflows' `python-version`.

## The Compose stack job

It starts HireLoop the way a new user does (`README.md`):

1. `selfhost/supabase/generate-keys.sh` writes `selfhost/.env` from
   `.env.example`.
2. `docker compose config` checks the Compose file, and `docker compose build`
   builds the api and web images. Before the build it validates both live
   hosts' Caddyfiles, which no other check reads before a deploy, and the
   Compose file for a release's own images. The web image is built with no
   settings, as a release's is; the smoke test checks that they reach the pages.
3. `docker compose up -d --wait` starts every service and waits for each health
   check. Ollama and the monitoring sit behind Compose profiles, so they are
   left out.
4. `selfhost/smoke_test.py --jobs-wait 600 --logos --require-email-confirm` checks the running stack
   through its public addresses: the API, web and Supabase health, the
   sign-in and sign-up pages, the Jobs page filled from the postings
   snapshot, a real company's logo read through the web app and kept by the
   stack, a refused logo for a domain no posting names, then sign-up, the
   emailed confirmation link (Mailpit), sign-in, the signed-in API routes, the
   MCP server and deleting the account. The stack starts with
   `AUTH_AUTOCONFIRM=false`, and `--require-email-confirm` fails the run if
   the new account can sign in before its link is opened. When sign-in fails,
   the account is deleted through the Supabase admin API with
   `SERVICE_ROLE_KEY`, which is never printed.
5. `selfhost/observability_test.py` turns on the optional monitoring and waits
   until every panel of its dashboard has data (`docs/observability.md`).
6. `extension/test/browser/real.mjs` loads the extension in Chrome for
   Testing, makes an account through the API, fills every fixture form from
   it and checks that nothing is submitted. The API restarts with
   `AUTH_AUTOCONFIRM=true` first, because the script signs the new account in
   at once.

The same run on your own machine. The extension step leaves a test account
in the stack and turns on `AUTH_AUTOCONFIRM`, so run it on a stack you use
for testing, not the one that holds your own applications:

```bash
sh selfhost/supabase/generate-keys.sh
AUTH_AUTOCONFIRM=false docker compose -f selfhost/docker-compose.yml up -d --build --wait
python3 selfhost/smoke_test.py --jobs-wait 600 --logos --require-email-confirm
AUTH_AUTOCONFIRM=true docker compose -f selfhost/docker-compose.yml up -d --wait --no-deps api
CHROME_PATH=/path/to/chrome-for-testing npm --prefix extension run test:e2e
```

`--jobs-wait` and `--logos` need the internet: the Jobs page fills from the
snapshot on GitHub, and a logo is read from the company's own website. Leave
them off on a machine that has none.

## Not in CI yet

- `alembic check` (models against migrations) reports differences on `main`
  today: columns the migrations made that no model has, two nullability
  differences on `apply_reports`, and one index. Each needs a decision
  (migration or model change) before the check can be a gate.
- The extension's live runs (`test:workday-live`, `test:personas`,
  `test:ollama`) read real hiring-system pages or need a local model, so they
  stay manual.

## Skipping one advisory for a while

The Python audit (`pip-audit`) and the npm audits of `frontend` and
`extension` are required checks on `main`, so a new advisory against a
dependency with no fixed release blocks every pull request. Each audit step's
`SKIP_UNTIL` in `ci.yml` takes `id=last-day` entries: each advisory is skipped
through that day (UTC) and fails the audit again after it, with a warning in
the log. The npm one takes the advisory's GHSA id
(`.github/scripts/npm-audit.mjs`, since `npm audit` has no such option). Trivy
is required too; its accepted findings are in `infra/*/.trivyignore`. The
comment above each list says why each one is there. Add one only on the owner's call, keep it short, and remove it when
the fix is upgraded in. Today: CVE-2026-137940 in Pillow 13.0.0, until
2027-01-22 (Raymond, 2026-12-22).
