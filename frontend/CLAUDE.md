# CLAUDE.md — frontend

The Next.js app. It loads on top of the root `../CLAUDE.md`, which holds the
repo-wide rules.

@AGENTS.md

## Where this folder sits

`frontend/` is the whole Next.js project. Nothing above it is part of the
build. Next resolves `src/app` from the folder it runs in, so the project root
and `next.config.ts` must share a folder. The `@/` alias stops at
`frontend/src`. App code never reaches a path outside this folder, and
`backend/` is not importable from here.

Stack: Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict),
Tailwind CSS v4, Base UI through shadcn, ESLint 9, Prettier. Node 20.9 or
newer; the root `.nvmrc` names 22.

**Safari 16.4 is the browser floor** (the floor of Tailwind v4 and Next 16).
A feature newer than that needs a fallback or a reason it may stay broken.

- A text box that grows with its text is a `GrowTextarea`
  (`components/grow-textarea.tsx`), never a bare `field-sizing-content`
  textarea. Older Safari keeps the box at one row and hides the rest.
- pdf.js loads through `loadPdfjs`, which picks its `legacy` build on older
  Safari. Never import pdf.js at the top of a module.
- Cosmetic gaps are fine (View Transitions, `scrollbar-gutter`,
  `text-wrap: pretty`): they do nothing in older browsers.

## What the app is

The HireLoop website: a job seeker signs in, fills a profile and an
experience bank, builds and tailors resumes and cover letters, browses the
Jobs page, tracks applications and queues jobs for the Chrome extension to
fill. Most people run HireLoop themselves: this app is one container in the
Docker Compose stack, or `npm run dev` on your own machine
(`../selfhost/README.md`). The shared live site runs the same container
(`../infra/*/host/`).

The app holds no data and no business rules. It draws what the Python API
returns and sends what the user does back to it.

## Commands

Run scripts from `frontend/`. The root `package.json` forwards the same
scripts with `npm --prefix frontend run <script>`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 (Turbopack) |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run lint` / `lint:fix` | ESLint |
| `npm run format` / `format:check` | Prettier |
| `npm test` | Node's test runner, pure modules only |
| `npm run test:coverage` | The website tour in a real browser, with the 80% floor. Needs the Compose stack and a `HIRELOOP_COVERAGE=1` build, so let CI run it, weekly or by hand (`../docs/ci.md`) |
| `npm run clean` | Removes build output (`scripts/clean.mjs`) |
| `npm run favicon` | Rebuilds the favicon and the extension, desktop and iOS icons from `public/hireloop-icon.svg` (`scripts/make-favicon.mjs`) |

Notes the scripts do not say:

- **Install with `npm ci` inside `frontend/`.** Plain `npm install` rewrites
  `package-lock.json`. Use `npm install <pkg>` only to add a dependency, and
  only here. On a Mac it can drop the top-level `@emnapi/core` and
  `@emnapi/runtime` lock entries (optional, for wasm32). Then `npm ci` on
  Linux fails with "Missing: @emnapi/runtime from lock file". Copy the entries
  back from the last good lockfile and check with `npm ci` in a `node:22`
  container.
- **`typecheck` runs `next typegen` first.** `LayoutProps` and `PageProps`
  are generated route types that a fresh clone lacks. Bare `tsc` fails.
- **Tests are Node's own runner**, for pure modules only. There is no
  component runner; the browser tests are the website tour, `e2e/`, where a new
  page goes in `pages.mjs`. `npm test` passes
  `--experimental-strip-types` itself, because Node 22 before 22.18 does not
  strip types. A test sits beside its module as `<name>.test.ts` and imports
  it with the `.ts` extension. So the module under test must use relative
  imports with the `.ts` extension, never `@/` and never a bare path. A
  type-only import may use `@/`, since it is erased.
- **`node --test` reads its paths as globs.** A test under a dynamic route
  folder (`[jobId]`, `[resumeId]`) runs nothing when you name it as it is.
  Write the brackets as `[[]jobId[]]` in a quoted path, or the run passes with
  "tests 0". A `$(find ...)` list skips those files the same way.
- **To test a resume upload,** use a file from `frontend/public/resumes/`.
  The folder is git-ignored because it holds real resumes. Put your own file
  there, and delete the upload when you finish.

## Environment variables

Env lives in `frontend/.env.local` (template: `.env.example`). Next reads
`.env.local` over `.env`.

| Variable | Kind | Use |
| --- | --- | --- |
| `API_URL` | server | The Python API, `http://localhost:8000` by default. Never `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SUPABASE_URL` | public | The Supabase (GoTrue) gateway. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | The anon key. It is public by design. |
| `NEXT_PUBLIC_SITE_URL` | public | This deployment's own address, for share cards (`metadataBase`). Defaults to `http://localhost:3000`. |
| `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` | public | Optional. Company logos beyond what the scraper found. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | optional | Bot check on signup, sign-in and Forgot Password. Leave empty and the widget and the check are off. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional, server | Google sign-in through the app's own callback. Unset, Google goes through Supabase. |
| `CONNECTOR_API_URL` | server | The API's public address for the Claude connection's links, when it is not `API_URL`. Same value as the backend's. |
| `UPDATE_CHECK` | server | `off` stops the account menu's check for a newer release (`lib/update-check.ts`, `docs/releases.md`). On by default. |
| `NEXT_PUBLIC_EXTENSION_INSTALL_URL` | public | Where "Add to Chrome" links. Empty means this site's `/extension-setup`. |

- **Read a `NEXT_PUBLIC_*` value only through `publicSetting(name)`**
  (`src/lib/public-settings.ts`), or `usePublicSetting(name)` where a client
  component draws with it. `process.env.NEXT_PUBLIC_X` is written into the build,
  and one image serves every self-hosted site, so a direct read would hold the
  build's value there. The server reads its environment, then the build's
  value; the browser reads `window.hireloopSettings`, which the root layout
  writes. Pages built ahead of time hold `http://<name>.invalid` until
  `scripts/web-settings.mjs` fills them in as the container starts. A new
  setting goes into `public-settings.ts`, that script,
  `selfhost/web.Dockerfile` and `selfhost/docker-compose.yml`.
- **The service-role key never appears in this folder.** One `NEXT_PUBLIC_`
  prefix would put it in every browser. Only the anon key comes here.
- **A clone with no env file still boots.** The session step in `proxy.ts`
  does nothing without the Supabase variables, and fixtures render.

## App Router layout

```
src/app/
  (landing)/    the public pages: home, features, privacy, terms, docs
  (seeker)/     the signed-in job seeker app, one folder per screen
  login/ signup/ onboarding/ auth/   sign-in, signup, onboarding, callbacks
  admin/        operator pages (scrape health, resume readings)
  api/          route handlers (see "Server actions and route handlers")
  connect/      the Claude connection's links
  extension-setup/   install page for the HireLoop Chrome extension
  design-kit/   a live page of the tokens (dev only, 404 in a production build)
src/components/ui/       hand-written primitives that screens import
src/components/shadcn/   vendored shadcn files (read-only, see docs/shadcn.md)
src/shared-ui/           shared design tokens and primitives (its own CLAUDE.md)
src/lib/                 server helpers, actions, pure logic and their tests
src/proxy.ts             Next 16's middleware (session refresh)
```

- **Route groups.** `(landing)` and `(seeker)` share no layout. The seeker
  layout has a `@modal` slot.
- **A landing section the page stops drawing is deleted**, with its copy
  in `(landing)/data.ts` and its styles in `landing.css`, not kept
  unmounted. Git history keeps the old sections (removed 2026-12-16).
- **Pages render a `<div>`**, not `<main>`. The layout provides the landmark.
- **A screen's fixture data lives in a sibling `data.ts`**, so a clone with
  no API still draws something.
- **A slow seeker page gets a `loading.tsx`** drawn in its own frame, so the
  shell does not jump while data loads.
- **A long list mounted in the browser draws its first screenful first**
  and the rest in a transition (`jobs/feed-list.tsx`, `FIRST_DRAW`). Drawing
  all 50 job cards held the Jobs page for ~600 ms on a slowed CPU after the
  data had arrived. Hydration, a snapshot or a Back with kept pages still
  draws the whole list at once: its HTML or its scroll place is already
  there. `content-visibility: auto` on the cards was tried and did not show
  the page any sooner (2026-12-12).
- **Promote to `src/components/` on the second consumer.** A component used
  by one page stays in that page's folder.
- **The business (company) side is hidden.** `proxy.ts` sends `/company*` and
  `/onboarding/company` to `/coming-soon`. Delete that block to bring it back.
- **Hidden features keep their code.** Each is a plain constant in a
  `live.ts` module, such as `INBOX_LIVE` (`(seeker)/inbox/live.ts`) and
  `PRICING_LIVE` (`(landing)/pricing/live.ts`). `next.config.ts` reads
  `PRICING_LIVE`, so that module must stay import-free; keep the others that
  way too. Flip one to bring the feature back.
- **Inherited and inert.** Some pages come from the upstream project and do
  nothing in a self-hosted stack: `app-session`, the Desktop
  App tab under Auto Apply, `uninstalled`, the fill-health and fill-report
  admin pages. Leave them alone unless you are removing them.

## Auth and the API

**This app does not talk to the database.** It has no ORM, no pool, no
schema and no migrations. A query belongs in an API endpoint, reached through
`lib/api.ts` and `lib/auth.ts` (both server-only, using `API_URL`). Supabase
Auth issues the session. The Python API verifies the token and authorizes.
**Read `../backend/CLAUDE.md`'s Auth section before you touch auth or add an
API call.** The sign-in, signup and OAuth flows on this side are in
`docs/auth.md`.

- **The token travels server-side.** The browser holds only Supabase's `sb-*`
  cookies. Server code reads the access token and forwards it as a Bearer
  header (`apiFetch()`). The API never sees cookies and needs no CORS.
- **The browser reaches only a few Auth paths.** This app calls GoTrue
  from the server, inside Docker. The cloud edge opens only `/auth/v1/verify`,
  `/authorize`, `/callback` and `/health` on the public Supabase hostname
  (`../docs/auth.md`, "The public edge"). A flow that sends the browser to
  another Auth path adds it there first, or it 404s in a deploy.
- **Use `getClaims()`, not `getSession()`,** for any decision made here.
  `getSession()` is fine to fetch a token to forward. `getSessionUser()` reads
  `accountType` from the verified claims (`app_metadata.account_type`, written
  only by the API with the service-role key). Use it for "applicant or
  company" on the Next side. Do not use `getCurrentAccount()` for that:
  `/auth/me` costs an API call on every soft navigation.
- **Cookies are httpOnly and live 7 days idle** (`lib/supabase/cookies.ts`).
  Set `maxAge` in that helper's `setAll` path, never through
  `createServerClient`'s `cookieOptions`: @supabase/ssr 0.12 overwrites it.
  httpOnly holds only while no `createBrowserClient()` exists.
- **Every page sends the baseline security headers** (`next.config.ts`
  `headers()`): no framing by other sites, `nosniff`, a strict referrer
  policy, and no `X-Powered-By`. `/app-session` keeps its own stricter
  headers, so the rule leaves it out. HSTS is the edge's job (Caddy).
  `src/lib/security-config.test.ts` checks them.
- **A route handler builds redirects from `routeOrigin(request)`**, never
  `request.url`, which behind a proxy is the container's address.
- **`src/proxy.ts` refreshes the session** on every request that renders
  session-dependent content. Server Components cannot write cookies, so
  without it sessions die with the hour-long access token. It is a
  convenience, not security: the API checks every token. Its matcher leaves
  out the static marketing pages, so they prerender. **A new marketing page
  adds its name to the matcher's lookahead.** Every session-reading path,
  `/go-home` and `/api/session` must stay matched. It also leaves out
  `/company-logos/*` and `/practice/*`, public route handlers that read no
  session. Images skip it only where `public/` keeps them (the top level,
  `demo/`, `hiring-systems/`): a skip on any image extension let
  `/company/x.png` past the business gate (2026-12-13 audit). A new image
  folder in `public/` goes in that list. `src/lib/route-gates.test.ts` reads
  the matcher and checks these paths.
- **An auth action never lets an API call throw** (`lib/api-answer.ts`:
  `reach`, `readAnswer`). fetch rejects when the API is down or past the
  10 s read limit, and `response.json()` rejects on a body that is not JSON.
  Uncaught in a server action, the form showed Next's generic error, and a
  password sign-in that had already set the session stayed half signed in
  (2026-12-12). A failure after Supabase set the session signs it out with
  `signOutHere` (`lib/sign-out-here.ts`), as `lib/oauth-finish.ts` does.
- **A Google or LinkedIn button is drawn only when its provider can work**
  (`lib/sign-in-providers-server.ts`, from Auth's `/auth/v1/settings`).
  A new place that draws a provider button must use it: server pages call
  `signInProviders()`, prerendered pages wrap the button in `ProviderGate`.
  Unreadable settings show both. Never send a setting value to the browser,
  only the two flags (`docs/auth.md`).
- **A sign-up button on a marketing page sits in `SignUpSwap`**
  (`(landing)/sign-up-swap.tsx`), with `WaitlistButton` as its invite-only
  side. Without it an invite-only site offers a sign-up that is refused.
- **`/login` and `/signup` send a signed-in visitor home**
  (`redirectIfSignedIn` in `lib/session.ts`). Every sign-in path picks its
  destination with `homePath` (`lib/auth.ts`).
- **Signup goes through `POST /auth/signup`,** never `supabase.auth.signUp()`.
  The browser-side call can only write `user_metadata`, which the user can
  edit, so it cannot hold the account type. After signup the user confirms
  the email link at `/auth/confirm` (or, on a stack with `AUTH_AUTOCONFIRM`,
  the signup action signs them in).
- **Never export a token-returning helper from a `"use server"` file.** Every
  export there is a browser-callable endpoint. Token helpers (`session.ts`)
  and Server-Component-only reads (`job-queries.ts`) live in `server-only`
  modules that action files import. Likewise never export a function that
  fetches a URL or path it is handed: any page script could call it with any
  argument, which is an open fetch proxy (SSRF). Keep such helpers unexported
  or in a `server-only` module.
- **A key the API's Pydantic schema does not declare is dropped silently.**
  A schema with `extra="forbid"` (the entry PATCH's `EntryUpdate`) fails the
  whole request with a 422 instead. So a request body names the fields it
  sends and never spreads an object the API returned. A field you add to a
  body does nothing until `backend/app/schemas/` declares it too.
- **A profile link becomes an href only through `safeHref`**
  (`lib/profile-links.ts`), which allows http(s) alone. Older saved links may
  hold any text, `javascript:` included.
- **Any other link out from API data (a job's `apply_url`, a named fact's
  `url`) goes through `externalHref`** (`lib/path-segment.ts`): http(s) only,
  no user name, localhost allowed. Null renders the text without a link.
- **An id or other value in an API path goes through `pathSegment`**
  (`encodeId` in `lib/applicant-call.ts` is the same). `encodeURIComponent`
  leaves `.` and `..`, which fetch resolves up a level; `pathSegment` sends
  `-` for them.
- **The upload limit lives in three places that must agree:** the API's
  `MAX_UPLOAD_BYTES`, `MAX_AVATAR_BYTES` in `lib/avatar-rules.ts`, and
  `serverActions.bodySizeLimit` in `next.config.ts`. The last must stay above
  5 MB plus multipart overhead (`6mb`), or Next rejects the request before the
  action runs.
- **Turnstile** (`components/turnstile.tsx`) is optional. A form passes its
  action state as `resetKey`: a token passes one check only, and the form's
  reset empties the widget, so without a reset every retry fails.

### The test account

Never create a test account on someone else's stack. On your own stack,
create a local account in the app, or set `AUTH_AUTOCONFIRM=true` for the API
so signup needs no email. With the default stack, the confirmation email lands
in Mailpit (the stack's mail catcher). Delete test uploads when you finish.

## Server actions and route handlers

- **A route handler builds redirect URLs with `routeOrigin(request)`**
  (`src/lib/route-origin.ts`), never `request.nextUrl.origin` or
  `request.url`. In the Compose image Next binds `HOSTNAME=0.0.0.0`, so those
  gave `http://0.0.0.0:3000/...`: the email confirm and password-reset links
  landed on a host with no session cookie ("Auth session missing!").
- **A signed Storage URL the web server fetches itself** goes through
  `supabaseUrlForServer` (`src/lib/supabase/public-url.ts`). The API hands out
  browser-address links (`localhost:54321`), which the web container cannot
  reach.

- **A client screen never loads through several server actions.** Next runs
  them one at a time per client, so a page that looks parallel pays N round
  trips in a row. Use one action that runs `Promise.all` on the server, or a
  server component.
- **A slow read the user can repeat goes through a route handler** under
  `app/api/`, which `fetch` runs beside the actions. The resume preview
  (`app/api/resume-preview`) renders a PDF per resume opened. As an action it
  would hold every other action behind each render.
- **A route handler reads its JSON body with `readJsonObject`**
  (`lib/read-json.ts`), never a bare `request.json()`, which answers 500 on a
  bad body. A redirect target from a query or form value goes through
  `signInNext` or `inAppNext` and is joined to our own origin; a handler never
  fetches a URL the browser sent.
- **Shell components start reads that do not depend on `/auth/me` together
  with `getCurrentAccount`** (`account-status.tsx`). Otherwise the account chip
  waits on two API calls in a row on every hard load.
- **The Gmail OAuth finish is a route handler** (`settings/notifications/gmail-finish`).
  It stays at that address though Gmail is connected in Integrations: the API and the desktop app name it. The API's callback has no sign-in, so the browser lands here and the
  signed-in token completes the flow. Never complete it from the callback
  alone: the state must be checked against the session (login CSRF).
  Google Calendar's is `settings/integrations/calendar-finish`; both call
  `finishGoogle` (`lib/google-finish.ts`).
- **Every read from the API gives up after 10 seconds** (`lib/api-timeout.ts`),
  so a slow API fails the read instead of holding the page.
- **`apiGet` takes no `revalidate`.** Next keeps no answer between requests
  here. A slow public read is kept by the API
  (`backend/app/queries/jobs/kept_options.py`) or
  read once per visit in a layout.
- **The feed's reads send the viewer's token when there is one**
  (`viewerToken` in `(seeker)/jobs/listings.ts`), so the API can leave out a
  signed-in user's applied jobs. They never take `revalidate`: Next would
  cache one user's list and serve it to all.
- **No copy of a page is kept in the browser.** A signed-in page is never
  drawn again from the router's cache (no `staleTimes`). Most saves clear no
  page cache, so a stale copy drew the page from before the save, and the next
  save sent the old fields back over the edit.
- **The Tracker's Export CSV is built in the browser** (`applications/
  export-csv.ts`) from the rows the filters show, in the layout's order. A
  column goes in only when the tracker's read carries it (no Last Updated:
  applications have no such date). Cells that would run as a formula get a
  leading `'`.
- **The Tracker's Add Job** (`applications/add-job.tsx`) sends the link,
  title, company and description the user typed. Never fetch the link here or
  in the API (SSRF). The description is drawn as text, never as HTML.
- **A saved, in progress or applied job is off the Jobs page.** The tracker
  holds it.
  Possible Connections are drawn before applying too: the job page's Overview,
  the application page and the company page, never in the Company tab.
- **An application changed outside this tab shows by itself.** `LiveStages`
  (`(seeker)/jobs/live-stages-watch.tsx`, in the seeker layout) reads
  `/api/application-stages` when the tab is shown again and every 15 seconds
  while it is visible, and passes each changed job to `rememberStage`. Home, the
  Tracker and Auto Apply are drawn again too (`needsRedraw`). Until 2026-12-30 a
  job the extension had submitted stayed Queued on the Jobs page. A failed read
  changes nothing, so it must never answer an empty list.
- **Hide This Company** (`(seeker)/jobs/use-hide-company.ts`, #364) is in a
  job's menu and on the company's page, for a signed-in applicant. The API
  leaves the jobs out; `rememberHidden` takes them off the lists already on
  screen. Settings > Job Preferences lists them with Show Again.
- **Report Job** (`(seeker)/jobs/report-job.tsx`) only sends a report. Merging
  (`applications/merge-dialog.tsx` with `admin`, Admin > Job Reports) is for admins, and
  the API refuses anyone else. Every window of the kind asks which job to **keep**, with
  Cancel and Keep This Job, never what to delete: Raymond found "Which One Do You
  Keep?" over a red Delete button contradictory (2026-12-31).
- **Follow** (`components/follow-button.tsx`) is drawn only for a signed-in
  applicant. A directory card is not one big link: its name's link covers the
  card and the button sits above it, since a button cannot go inside a link.
  `?followed=1` is the Followed filter.
- **A job list narrowed to one company keeps `?company=`** through Load More
  (`companyQuery`, `lib/companies.ts`): `loadMoreJobs` rebuilds the query from
  the filters and drops any key it doesn't know.
- **My Profile's cache lives in the seeker layout** (`profile-cache.tsx`),
  never in a module variable. A module variable would show one account's
  profile to the next person in that browser tab after sign-out.
- **The Jobs page's session stores leave at sign-out.** Each
  `sessionStore` (`(seeker)/jobs/session-store.ts`) keeps one account's list,
  match scores and stages in a module variable and in sessionStorage, and
  both outlive Sign Out in the same tab. `clearJobSession()` drops them all,
  called beside `clearLocalDrafts()` at Sign Out (the account menu and
  Settings), Delete Account and the login page's mount. A new store adds its
  key to `JOB_SESSION_KEYS`; `sessionStore` takes no other. Until 2026-12-12
  the next account in that tab saw the last one's scores and stages.

## Conventions

- **Copy is Title Case, with named exceptions.** Title Case for page titles,
  section, card and dialog headings, empty-state titles, buttons and links
  that act as actions, menu items, tabs and segments, filter and field labels
  and their options, column headers, badges, pills and stage names, and an
  accessible name with no visible text. Sentence case for helper text,
  descriptions, subtitles, other tooltips, placeholders, empty-state body
  copy, error and validation messages, and a measured value outside a badge
  ("Over 7 days"). An answer quoted from a self-identification form keeps the
  form's own words. A label that doubles as a value (the composer's
  "Full-Time") changes together with every comparison against it.
- **Job terms in copy:** a hiring system (Greenhouse, Workday) hosts company
  job boards, which list job postings. HireLoop's own `/jobs` is "the Jobs
  page". Never call a hiring system a "job board".
- **One Button:** `components/ui/button.tsx`. It answers to shadcn's variant
  and size names and paints HireLoop's design (`docs/shadcn.md`).
- **Icons are Phosphor's, from `@phosphor-icons/react/ssr`.** The main entry
  reads a React context a server component cannot. Lint fails on the main
  entry. Never install `lucide-react`. Weights the app draws are listed in
  `components/icon-weights.ts`; a loader cuts the rest from the bundle. A new
  weight goes in that list first.
- **A bare glyph button takes `place`,** never a size class. A tooltip is for
  a glyph that could mean two things.
- **One mark for Scout and AI:** `SparkleIcon`.
- **A match score is red, orange, yellow or green,** only through
  `matchColor()`. Stage and match colours come from `stage-colors.ts` and
  `match.ts`, never inline.
- **Build class strings with `cn()` from `@/lib/cn`.** It carries a
  tailwind-merge config for the app's custom scales. A new design token goes
  in that config too, or merges quietly do nothing.
- **Tailwind v4 is configured in `src/app/globals.css`** through
  `@theme static`, and the tokens live in `src/shared-ui/tokens.css`. Name a
  variant for its role, never its look.
- **Every colour comes from a token, so the dark theme follows** (the
  `.dark` class, `src/app/theme-dark.css`, `docs/design.md`). A new colour
  token takes a dark value there too. `bg-white`, `text-black` and slate steps
  stay light in the dark theme.
- **Every white block on a seeker page is `ui/card.tsx`.** Reuse before
  drawing: before you draw a banner, a toolbar control, a group heading or a
  panel, find the one the app has and use it. Move it to `components/` if it
  lives in one page. A change to one page table is checked on the others.
- **Every page table picks the same way:** `PickBox` in its first cell,
  Select All in that heading, and `SelectionBar` over its filter row. Rows
  fill with `rowFill` and frozen cells with `frozenFill`
  (`components/fill-page.ts`). Draw a frozen column's edge as a 1px `after:`
  line inside the sticky cell, never a `box-shadow` outside it.
- **A delete asks first,** with `ConfirmButtons` or a delete dialog.
- **Reading text is 12px or more.** Contrast is measured on white and on the
  `well` grey.
- **A colour for words is not a colour for fills in dark mode.** `text-brand`,
  `text-danger`, `text-advanced` and `text-positive-ink` read `--text-color-*`; `bg-*` reads
  `--color-*`. One shared value cannot hold 4.5:1 both under white words and on
  a dark panel, and every dark page failed until 2026-12-24.
  `lib/theme-contrast.test.ts` measures both themes: add a new pair there. It also keeps dark surfaces and
  edges apart (`docs/design.md`, Light and dark).
- **A `role="combobox"` button needs an `aria-label`.** Screen readers do not
  read its inner text as its name.
- **A resume looks and acts the same on every page that shows it.** Keep the
  Resumes list and the Cover Letters table on the same column constants.
- **Cover letter calls name their fields.** `lib/letter-actions.ts` builds
  each body from the keys the API's schema declares (`GenerateInput`), never
  a spread (`max_words`, the Write dialog's Word Limit, included). The Download action reads the file as bytes and hands it to
  `saveFile` in base64, like a resume. A GET has the 10 second read limit, so
  a PDF that takes longer to render fails with the API's error, not a hang.
  Letters in the library are never faked: a failed read shows `LoadFailed`.
- **Resume facts are edited in the experience bank only.** An upload writes
  its reading into the bank (ADR 0004, `../docs/bank_by_resume.md`). No screen
  holds a second copy of an upload's facts. The preview before a save reuses
  the bank's own rows and dialogs (`EntryRow`, `EntryDialog`, `SkillGroups`)
  and never draws its own.
- **The upload screens say a reading takes a few seconds** ("Reading your
  resume…") while the API reads with AI first and the parser behind it
  (ADR 0006).
- **My Profile holds the facts about the user; Application Info holds what
  only auto apply uses.** The standard answers every application asks (Work
  Authorization, Application Answers, Voluntary Self-Identification) are
  edited on My Profile (`(seeker)/profile/answer-cards.tsx`), under the cards
  an employer sees, because the user looks for them there (2026-12-12). The
  Answer Bank, Transcript and Writing Samples stay in Application Info
  (`(seeker)/auto-apply/info/`). Their old addresses forward
  (`MOVED_PARTS` in `info/sections.ts`): never delete a forward, since
  bookmarks and older extension copies still open them. The
  self-identification card stays closed while reading (`concealed`).
- **Auto Apply's settings are the student's own** (`lib/auto-apply-settings*.ts`,
  Settings > Auto Apply and Experimental Features): Auto Apply is off until
  the student agrees to `auto-apply/permission.tsx`'s dialog, Submit for Me is on
  until turned off and locked while Auto Apply is off, and the Swipe tab is off until ticked on. A switch saves
  through `saveAutoApplySetting`, which sends that one value. Open queued jobs
  only through `useOpenApplications`, which asks first. Inside Settings, itself a
  dialog, wrap the switch in its own `AutoApplyPermission`, or a click in the
  question closes Settings.
  A new experimental feature gets a row in Experimental Features, off by
  default, and its screen says how to turn it on when opened by address.
- **The Privacy Policy and Terms (`(landing)/privacy`, `(landing)/terms`)
  describe the self-hosted app as it is.** A new outbound call, a new stored
  secret or a change to what the extension may do updates the Privacy
  Policy's lists in the same change (its outbound list follows
  `../selfhost/NO-PHONE-HOME.md`), and every edit to either page bumps
  `LEGAL_UPDATED` in `legal-page.tsx`. Never describe a hosted HireLoop there.
- **Never render an unsafe URL or raw HTML from the API.** Links go through
  `safeHref` or `externalHref`; there is no `dangerouslySetInnerHTML` outside vetted spots.
- **Cross-platform scripts.** The team works on macOS, Linux and Windows.
  Every npm script is a single binary call (use `--prefix` to reach other
  folders). A script that needs more steps becomes a Node script under
  `scripts/`. No `rm -rf`, `&&`, `$(...)` or `cd` in `package.json`. Quote
  a pattern with `\"`, never `'`: Windows keeps single quotes, so `npm test`
  matched no files there and still passed. Build paths with `node:path`. Line endings are LF (`.gitattributes`).
- **`src/react-canary.d.ts`** types the React canary APIs the app uses
  (`ViewTransition`). Keep it when upgrading React.
- **Prettier** runs from `frontend/` and skips the markdown docs.
- **The shared UI folder** `src/shared-ui/` has its own rules in its
  `CLAUDE.md`. Nothing there imports Next.

- **Filter choices, names and limits live in `shared/app-contract.json`**, not
  here. Edit that file and run `node shared/sync.mjs`; `filterOptions` and
  `contractFilter` (`src/lib/contract-options.ts`) read the copy. The apps get
  the same list, so typing a choice here would leave them behind.

## Where to read before you change a screen

- Screen behaviour (Jobs page and filters, job posting page, Home,
  Applications, Calendar, My Profile, Resumes and Experiences, Scout's panel,
  onboarding, Settings): `docs/screens.md`.
- Shells, widths, colours, a `ui/` component, design principles:
  `docs/design.md`. A break from its principles that you do not fix goes in
  its still-open list.
- Animation, transition, hover or press state, `<ViewTransition>`, shallow
  routing: `docs/motion.md`.
- The resume editor, its live page, Fit to One Page, Tailor's review:
  `docs/editor-walkthrough.md`, then `../docs/live_page.md`,
  `../docs/cut_to_one_page.md` and `../docs/tailor_resume.md`.
- Sign-in, signup, OAuth, password reset: `docs/auth.md`.
- The film on the `/demo` page (`public/demo/`), how to render it again and
  what it may show: `docs/demo-film.md`. The recorded tour it replaced:
  `docs/demo-video.md`.
- shadcn components and their local forks: `docs/shadcn.md`.
- Search: `../docs/search.md`. Sent resumes: `../docs/sent_resume.md`. Cover
  letters: `../docs/cover_letters.md`. Email tracker: `../docs/email_tracker.md`.
  Custom sections: `../docs/custom_sections.md`.

## Admin pages

`(seeker)/admin/` is the Admin page (profile menu > Admin): Users, Waitlist,
Feedback, Job Reports, Admins and App Health among others, one `?tab=` each, in the app's own shell. What each
admin may do to whom is `rightsOver` (`lib/admin-accounts.ts`); the API checks
it again. App Health, for the main admin only, links to the older pages below.
The tabs live in its layout, and `page.tsx` awaits only the address: each tab
reads inside a `<Suspense>` keyed by the query, since `loading.tsx` does not show
again when only the query changes. An `await` of the API in the page itself
brings back a click that shows nothing (2027-01-01).

`app/admin/` holds operator pages behind the admin account type (scrape
health, resume readings). The API decides who may read them. The Next side
only hides links. A new admin page registers in `admin/pages.ts` and shows
`refuse.ts`'s message to a non-admin.
Both admin layouts turn a non-admin away before the skeleton is sent: once
`loading.tsx` has streamed, a 404 can no longer set the status.

## Still open

- **The package name** `workit` in `package.json` should become `hireloop`.
- **Inert upstream pages** (listed under "App Router layout") should be
  deleted once nothing links to them.
- **`isApplicant()` is true for an applicant while the API is down,** because
  it reads the token's claim. "Did You Apply?" then shows, and marking fails
  with its own error.
- **The `/api/session` and proxy matcher** list is maintained by hand.
  `src/lib/route-gates.test.ts` checks known paths, not new ones.
- **Landing-page copy** may still carry upstream wording. Check it against the
  product name and the self-hosted setup.
- A job the extension tracked or a user added has no `GET /jobs/{id}` (it is not listed); `getApplication` reads it, and its `/jobs/{id}` page redirects to `/applications/{id}`, so links to a job never need to know which it is. The application page must not read that 404 as a closed posting: `open === false` alone says closed (`applications/[jobId]/no-description.ts`).
