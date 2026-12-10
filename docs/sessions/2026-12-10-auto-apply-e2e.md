# 2026-12-10: end-to-end testing of the autofill extension

## What changed
- **New end-to-end run** `extension/test/browser/real.mjs` (`npm run
  test:e2e`): the extension in Chromium against the real compose stack. It
  makes an applicant through the API (profile, links, Application answers,
  two jobs, a school, skills, a resume PDF), signs in through the popup and
  fills every fixture, then checks drafts, tracking, tokens, sign-out, the
  sign-in brake and a stopped API. Helpers: `harness.mjs` (page server,
  test copy of the extension, launch), `stack.mjs` (seeding),
  `stub-llm.mjs` (an OpenAI-compatible stand-in that records prompts).
- **New harder fixtures**: `react-app.jsx/.html` (React 18 + react-select,
  bundled on the fly with esbuild; React state echoed so the test sees
  whether React noticed), `workday-multistep.html` (six steps, listbox
  popups, month/year spin buttons, disability checkboxes),
  `hard-generic.html` (four file inputs, EEO radios, race checkboxes, yearly
  salary and hourly rate, nested and slotted shadow DOM, a question revealed
  by an answer, a delayed and a scroll-rendered section, required checks, a
  hidden prompt-injection text), `iframe-host.html` + `iframe-form.html`
  (same-site frame and a job-board host's frame, resolved locally).
- **Extension fixes** (each with a unit test): the panel crashed when the
  filler was injected a second time, so multi-step forms kept the first
  step's results; a referrer's name got the applicant's name; combined
  race/ethnicity questions picked "White (Not Hispanic or Latino)" for a
  Hispanic applicant; Workday's work-history "From" month/year boxes got the
  earliest start date; revealed follow-up questions weren't filled (now up to
  three scan passes); react-select location lost the typed text while the
  panel said "typed in" (now searches, picks city + state, or flags it);
  required split dates weren't flagged; Track guessed company "127" from an
  IP; the refresh token sat in `chrome.storage.local`, readable by content
  scripts (now in the extension's IndexedDB); panel "open form" links
  accepted `javascript:` and look-alike addresses.
- **API fixes**: page text could close the draft prompt's `<job_page>` fence
  (fence tags in untrusted text are now inert); new `POST
  /autofill/session/logout` so Sign out revokes the refresh token at
  Supabase Auth (it only deleted it locally before); an unused import left
  by the removed engine test failed ruff.
- **Compose**: `AI_AUTOFILL_CAP`/`AI_AUTOFILL_SHARE`/`AI_DAILY_POOL` and
  `SUPABASE_ANON_KEY` (from `ANON_KEY`) now reach the API; before, the
  documented cap couldn't be changed and sign-in sent the service key as
  `apikey`.

## Results (all against the compose stack, Chrome for Testing 158 headless)
| Area | Result |
| --- | --- |
| Fill: Greenhouse, Lever, Ashby, Workday step, SmartRecruiters, generic | pass |
| Fill: React/react-select, Workday multi-step, hard page, frames | pass (after fixes) |
| Resume attached byte for byte; nothing POSTed; unknowns flagged | pass |
| Drafts via stub model: no identity in prompt, fences, placeholders, failures not counted, cap 429 | pass |
| Auth: wrong server, unreachable server, http to public host, rate limit, refresh (401 path and real 90 s expiry), sign-out revocation, API stopped | pass |
| Track this application shows in web app /applications | pass |
| Backend `uv run pytest -n 4` (TEST_DATABASE_URL = stack Postgres on :54322) | 3136 passed, 131 skipped |
| `ruff check .` (backend) | clean |
| Extension `npm test` / `test:browser` / `test:e2e` | 44/44, 8/8, 27/27 |

The 131 skipped tests: 121 need Tectonic's package bundle
(relay.fullyjustified.net is blocked in this sandbox; the binary downloaded),
the rest need the removed proprietary engine or are skipped upstream
(KAN-319).

## Decisions
- Real job sites weren't fetched: the sandbox blocks them (greenhouse, lever,
  ashby all 403 at the proxy). Fixtures are hand-written in each system's
  style; React and react-select are the real libraries.
- Race: an option saying "Not Hispanic or Latino" needs a saved "no"; a
  Hispanic applicant gets the "Hispanic or Latino" option (EEO-1 counts them
  there whatever their race). Race checkboxes tick both.
- The test copy of the extension opens the panel's shadow root and grants
  the two local hosts; nothing else differs from the shipped files.
- A real model's obedience to injected text can't be tested with a stub;
  the run checks what reaches the model (fenced, no identity) instead.

## Not verified / open items
- No real model was reachable; drafts were tested only with the stub.
- Closed shadow roots can't be filled; another site's frame isn't filled
  (activeTab limit), only linked; a same-site frame gets a second panel and
  the top panel then says "Filled 0".
- Workday work history is not filled entry by entry; split date boxes and
  separate disability checkboxes are flagged for the applicant, not filled.
- Identity removal covers name, email, phone and links, not the street
  address or postal code; a page that shows them as text (a review step)
  would pass them to the model when the applicant presses Draft.
- The sign-in brake is per email, in one process's memory; it doesn't limit
  by IP and resets on restart.
- Host permission is granted per host name (all ports), e.g. all of
  `localhost` for `http://localhost:8000`.
- Chrome itself tried www.google.com and redirector.gvt1.com during runs
  (browser background traffic, not the extension); `test:e2e` now launches
  with `--no-proxy-server`.

## How to pick up
Stack: `docker compose -f selfhost/docker-compose.yml up -d --build --wait`
(here with `EXTRA_CA_FILE=~/.ccr/ca-bundle.crt`, `TECTONIC_BUILD=skip`,
`AUTH_AUTOCONFIRM=true`). Full run: set `SCOUT_BASE_URL=http://172.18.0.1:18901/v1`,
`SCOUT_MODEL=stub-model`, `AI_AUTOFILL_CAP=8`, `JWT_EXPIRY=90` in
`selfhost/.env`, `up -d auth api`, then in `extension/`:
`STUB_LLM_HOST=172.18.0.1 JWT_EXPIRY=90 HIRELOOP_COMPOSE=$PWD/../selfhost/docker-compose.yml CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.
Backend: `TEST_DATABASE_URL=postgresql://postgres:<POSTGRES_PASSWORD>@localhost:54322/postgres uv run pytest -n 4`.
