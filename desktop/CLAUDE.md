# desktop/

HireLoop for Mac, Windows and Linux: one Electron app, built, packaged and
tested on all three in CI. Like the Android app (`android/CLAUDE.md`), its HireLoop tab is the
website itself in a view, and its own screens swipe on matches (right: queue
for auto apply; left: skip) and show statistics. Swipe is experimental here
(Raymond, 2026-12-23: the phone apps are the ones with swipe; the main app
gets it behind Settings > Experimental Features): its tab, Go menu item and
tray item show only while the website's `swipe_deck` is on, read at sign-in,
at start, when the window comes to the front and when the HireLoop tab is
left (`refreshSwipe` in `main.ts`). A server older than the setting shows it.
It never fills or submits an application itself (the extension does, under Submit for me). Its own code talks to one host, the HireLoop API its user
typed; the view shows one site, the HireLoop website. How to use it:
`README.md`.

Why Electron: one codebase for both systems, and Playwright drives it on
macOS, Windows and Linux runners, so every check runs on the system it is
for (Tauri's WebDriver doesn't run on macOS). The repo already builds with
Node and esbuild.

## Layout

- `src/core/`: plain TypeScript, no Electron. The API client
  (`api.ts`, `HireLoopApi`), the address checks (`server-address.ts`,
  `web-address.ts`), the swipe deck's state (`swipe-deck.ts`), the Date
  Posted choices, the statistics (`stats.ts`) and the card's wording
  (`job-format.ts`). Everything with logic lives here, with a test in
  `test/`. Keep it in step with `android/core/` when a rule changes there.
- `src/main/`: the main process. The window, the menu, the IPC handlers,
  the encrypted session file (`session-store.ts`), settings, the
  HireLoop tab's website view (`website.ts`), and the menu bar or tray icon
  with its background check (`tray.ts`; what it counts and when it
  notifies is `src/core/alerts.ts`).
- `src/tray/`: the icon's images: a template image for the Mac's menu bar
  (black on clear, 16 and 32 px) and a color one for Windows, drawn from
  the Orbit mark like `assets/icon.png`.
- `src/preload/`: the window's only bridge to the main process.
- `src/shared/ipc.ts`: the bridge's contract (channels, `Result`).
- `src/renderer/`: the window: sign-in, the top bar, Swipe, Statistics.
  Plain DOM, no framework.
- `e2e/`: Playwright tests that drive the built app, and the stand-in API
  and website they run against (`stand-in.mjs`).
- `assets/icon.png`: the app icon, the Orbit mark from
  `frontend/public/hireloop-icon.svg` at 1024 px (drawn with ImageMagick from
  the same shapes). electron-builder makes the `.icns` and `.ico` from it.

## Commands

```bash
npm ci
npm run typecheck && npm run format:check
npm test              # src/core's unit tests (node --test, no Electron)
npm run build         # dist/: main.js, preload.js, renderer/
npm start             # the built app
npx playwright test   # end to end (xvfb-run -a on a Linux server)
npm run dist          # unsigned packages in release/, for this system
npm run smoke         # starts the packaged app once (HIRELOOP_DESKTOP_SMOKE=1)
```

`npm test` runs TypeScript straight from `node --test` with type stripping,
so `src/core` and `test/` use only erasable syntax (no enums, no parameter
properties) and import each other with `.ts` extensions.

CI (`.github/workflows/desktop.yml`) runs all of it on macOS, Windows and
Linux runners and keeps the Mac (`.dmg`, `.zip`, arm64 and x64), Windows
(setup `.exe`, `.zip`, x64 and arm64) and Linux (`.AppImage`, `.deb`, x64)
packages as the run's artifacts. On Linux it also installs the `.deb` with
Ubuntu 24.04's user-namespace restriction back on (the package's own
AppArmor profile is what lets Chromium's sandbox start), starts it with
GNOME Keyring running and checks the session is kept there
(`HIRELOOP_SMOKE_EXPECT_KEPT=1`), and starts the AppImage. Playwright can't
check the keyring: it starts Electron with `--password-store=basic`.

To try the Linux packages on a Linux server: `npx electron-builder --linux`,
then `apt-get install ./release/HireLoop-*-linux-amd64.deb` and
`xvfb-run -a npm run smoke -- /opt/HireLoop/hireloop`; the AppImage with
`npm run smoke -- release/HireLoop-*.AppImage --appimage-extract-and-run`.

## Tests

- Unit tests (`test/`): the API client against a stand-in fetch (sign-in
  checks the address first, no redirects, refresh once, sign out offline),
  the swipe deck, addresses, statistics, the card's wording, the settings
  file, the tray's one-look-at-a-time runner.
- End to end (`e2e/app.spec.ts`): the built app against
  `e2e/stand-in.mjs`, a local stand-in for the routes the app uses. Sign-in,
  swiping right and left, Undo, the keys, Date Posted, a card's company logo or letter, Statistics, the
  HireLoop tab keeping to the website, a website that doesn't open, a held
  key or double click swiping one card, the tray looking again after a
  swipe right and Undo, the tray saying the server can't be reached and
  clearing it (the tray's labels are recorded by wrapping
  `Tray.prototype.setContextMenu`), focus looks held back until a swipe,
  both pages' crash recovery, a maximized window
  coming back maximized (skipped where the display has no window manager,
  as under xvfb), a server
  that redirects, Sign out, a refused session and a relaunch. Links leaving
  the app are recorded by replacing `shell.openExternal` in the test, never
  opened.
- Against a real stack (`e2e/stack.spec.ts`,
  `.github/workflows/desktop-stack.yml`): the Compose stack as the Android
  emulator tests start it, seeded by `android/e2e/seed.py` (read, never
  changed here). The tests read the same account straight from the API and
  check the app against it: the deck is the API's matches, a swipe right
  queues and Undo takes it back, a swipe left skips and Undo restores, Past
  3 Days, Statistics, and the HireLoop tab opening the stack's website. With
  `HIRELOOP_E2E_API` set, `npx playwright test` runs only these; without it,
  only the stand-in's. To run them yourself: start and seed the stack as the
  workflow does, then
  `HIRELOOP_E2E_API=http://127.0.0.1:8000 HIRELOOP_E2E_WEB=http://localhost:3000 HIRELOOP_E2E_EMAIL=... HIRELOOP_E2E_PASSWORD=... npx playwright test`.
- `HIRELOOP_DESKTOP_USER_DATA` points the app at its own data folder; the
  tests use a fresh one each time. `HIRELOOP_DESKTOP_SMOKE=1` makes the app
  quit as soon as its window has loaded, printing "HireLoop desktop ready";
  `npm run smoke` uses it on the packaged app, which Playwright can't drive
  (its fuses turn off the inspector).

## Rules

- **The API is the source of truth**, through the same routes as the Android
  app (`android/CLAUDE.md`, Rules): `matches`, queue and pass with their
  `DELETE`s for Undo, and `GET /applicants/{id}/applications` for the
  statistics. A new count belongs in `src/core/stats.ts` with a test.
- **The web app's wording and grouping win.** Statistics counts a saved job
  as In progress, as the Tracker does (`frontend/.../applications/
tracker-stage.ts`); a card names its posting's site with the web app's
  list (`frontend/src/lib/job-source.ts`, `jobSite` here). Keep both in
  step when the website's change.
- **Sign-in is the extension's**: `POST /autofill/session`, `/refresh`,
  `/logout`, after `GET /autofill/config` says the address is HireLoop. A
  company account is refused.
- **One host, no redirects.** `parseServerAddress` takes `https://`
  anywhere and `http://` only for private addresses, never a user name,
  query or fragment. API calls go through an in-memory Electron session's
  `fetch` (the system's proxy and certificates, no cookies, no cache) with
  redirects refused, since one would carry the bearer token elsewhere.
- **Tokens stay in the main process.** The window asks for data over IPC and
  gets a `Result`; it never sees a token. The session file is encrypted with
  `safeStorage` (Keychain, DPAPI, and on Linux the desktop's keyring:
  GNOME Keyring or another Secret Service, or KWallet). A Linux desktop with
  no keyring gets Electron's fixed fallback key (`basic_text`), which
  protects nothing, so there the session is kept in memory only
  (`session-store.ts`, `canKeep`).
- **The window is locked down**: `sandbox`, `contextIsolation`, no Node, no
  `<webview>`, no new windows. Its pages come from the `hireloop-app://`
  protocol (`main.ts`, `serveAppFile`), never `file://`, with a CSP that
  allows no inline script or style, no network and no `style` attribute
  (set styles through `el.style`). Every IPC handler checks the call came
  from that page and checks each argument's type and size. Text from the
  server is always set as text, never HTML.
- **Every web app screen is the website's, not a copy.** The HireLoop tab
  (`website.ts`) loads the website in a `WebContentsView` under the top bar:
  - it stays on the website's origin (`sameSite`); any other link, redirect
    or new window opens in the default browser (http and https only);
  - its cookies are its own (`persist:hireloop-website`), apart from the
    app's API session; Sign out clears them;
  - no preload, no Node, no permissions but clipboard writes, and a
    certificate error is never overridden;
  - Electron's spell checker downloads dictionaries from Google, so it is
    off on Windows and Linux (the Mac's checker is local).
- **The website comes from `GET /autofill/config`'s `web_url`.** A loopback
  `web_url` with the API on another host becomes the API's host with the
  website's port (`guessWebAddress`); the user can type another.
- **The deck's filters are the Jobs page's** (`src/core/deck-filters.ts`,
  from `frontend/.../jobs/filter-query.ts` and the API's `read_filters`):
  Date Posted, Location, Role, Workplace, Job Type, Experience, Salary
  presets, Start Date and Sponsors Visas, sent to `matches` as the same
  query parameters, as the Android app's `DeckFilters.kt` does. Location,
  Role and Start Date come from `GET /jobs/locations` and `GET /jobs/facets`
  (`HireLoopApi.filterOptions`, loaded when the panel first opens, dropped
  at sign-out); codes, slugs and seasons must match the API's own patterns
  and caps (60, 60, 12) on read, on save and before any query. Salary offers
  only the units the picked job types are paid in, and a job type change
  drops a pay that no longer fits (`withJobTypes`), as the Jobs page greys
  it out. Keep the options in step when the Jobs page's change.
- **Packaged builds flip Electron's fuses** (`electron-builder.yml`): no
  `ELECTRON_RUN_AS_NODE`, no `NODE_OPTIONS`, no `--inspect`, the app only
  from its `app.asar`, whose integrity is checked, and encrypted cookies.
- **The background check reads only the user's server**: the applications
  list, while signed in, at start, every ten minutes, when the window comes
  forward and after a swipe right or its Undo (`queue`/`dequeue` in
  `main.ts`). One look runs at a time; a look asked for during another runs
  once after it (`core/one-at-a-time.ts`), so a swipe or sign-in during a
  slow look is never left out. The window coming forward looks (and reads
  the Swipe switch) only when its last such look or the sign-in was 30 s
  ago or more, a swipe or Undo came since, or the last look couldn't reach the server
  (`core/freshness.ts`). A failed look keeps the counts and adds "Couldn't
  reach your server · last checked <time>" ("Couldn't check your queue" for
  an error answer) to the menu and tooltip until a look works
  (`statusLines` in `core/alerts.ts`); the `applications` hook returns null
  only when signed out and throws otherwise. A notification goes out only
  when the number of jobs that need the applicant goes up (never for the
  first look after sign-in), and only while Notify Me is on (`settings.json`
  `notify`). The last notification is kept (one nobody holds can lose its
  click) and a newer one replaces it. Signing out stops the checks, clears
  the Dock badge and removes the last notification.
- **One card per press.** A held key's repeats never swipe, and a press or
  click while a card is still flying off (160 ms) is ignored (`go` in
  `renderer/app.ts`): a right swipe queues a job for auto apply, so no card
  is swiped before the applicant sees it.
- **Window state**: its normal bounds (`getNormalBounds`) and whether it was
  maximized are saved on close; a maximized window opens maximized (on a
  hidden start, when the tray first opens it). A window placed off every
  screen opens at the default place.
- **Crashes**: a crashed website page (`render-process-gone` in
  `website.ts`) shows the tab's address form saying so, and Open loads it
  again; the window's own page loads again by itself, still signed in, at
  most once a minute so a crash at start can't loop.
- **Open at Login** (the tray menu) is the system's own login item, read
  back from it each time, so there is no setting of ours to fall out of
  step. Only the installed app offers it (`app.isPackaged`): from a dev or
  test Electron it would register that Electron. On Windows the login start
  passes `--hidden` and the window waits for the tray icon. On Linux it is
  the desktop's autostart entry, `~/.config/autostart/hireloop.desktop`
  (`core/autostart.ts`, the path quoted as the Desktop Entry spec asks),
  starting the AppImage's own file when run from one (`APPIMAGE`).
- **Light and dark** (View > Appearance: System, Light, Dark, kept in
  settings). It sets `nativeTheme.themeSource`, so every page in the app
  reports that theme through `prefers-color-scheme`: the app's screens switch
  palette in `styles.css`, and the website follows on its own default
  (System). A pick made in the website's account menu still wins inside the
  HireLoop tab. The window's background before paint matches
  (`core/appearance.ts`). Playwright emulates a light page by default, so the
  e2e launches pass `colorScheme: null`.
- **Screen readers**: the Swipe buttons name their keys
  (`aria-keyshortcuts`), messages are a `role=status` region, and a hidden
  `aria-live` region (`#announce`) says each new top card once. Keep every
  drag or key action on a button too.
- **Company logos** on the cards come only from the user's own server
  (`GET /company-logos/{domain}`, `HireLoopApi.logo`), the icon the Jobs
  page shows, as the Android app does: no token goes with it, the domain
  must match the server's own `DOMAIN` pattern before it is put in a path,
  and only the six image types the server sends, up to 512 KB, are read.
  The main process keeps them for the session (`core/logos.ts`, 200, a miss
  kept too, emptied at sign-out) and hands the window a `data:` URL (the
  CSP allows `data:` for images only). With none, the tile shows the
  company's first letter, hidden from screen readers; the logo is named
  "<company> logo", as on Android.
- **Build-tool overrides** (`package.json` `overrides`): electron-builder
  26.18 still asks for tar 7, plist 3, and minimatch 10 and semver 7.7 in
  app-builder-lib and @electron/universal, which carry known advisories
  (dev only, so CI's `--omit=dev` audit doesn't see them). The overrides
  move them to tar 8, plist 5 and minimatch 11 (ESM packages with the same
  named exports, which Node 22 can `require`) and semver 7.8.6. Run plain
  `npm audit` here after changing a dev dependency. Drop an override once
  electron-builder asks for that version itself; the desktop workflow's
  packaging on all three systems is what checks they still work.
- Colors are the web app's (`frontend/src/shared-ui/tokens.css`), the same
  as the Android app's `Theme.kt`.
- Clean-room: WorkIt's own desktop app (`apply-agent/`, root `CLAUDE.md`) is
  another license and is never opened. This app is written from HireLoop's
  API and the Android app, and doesn't use the inherited `/apply-app`
  routes.

## Open

- **Signing.** The packages are unsigned (the Mac app is ad-hoc signed so
  Apple silicon runs it), so macOS Gatekeeper and Windows SmartScreen warn
  once. Signing the Mac app and notarizing it needs an Apple Developer
  Program membership (a Developer ID Application certificate, then
  `CSC_LINK`/`CSC_KEY_PASSWORD` and `APPLE_ID`/`APPLE_APP_SPECIFIC_PASSWORD`/
  `APPLE_TEAM_ID` as CI secrets, `identity` removed from
  `electron-builder.yml` and `hardenedRuntime` back on). Windows needs a
  code-signing certificate (or Azure Trusted Signing) and `win.signtoolOptions`
  or `azureSignOptions`. Both cost money, so the project owner decides.
- **No auto-update or GitHub Release** yet. Publishing the packages with each
  weekly release would mean a step in the Release workflow; auto-update
  (electron-updater) needs signed builds on the Mac.
- Windows shows notifications for the installed app (its Start menu
  shortcut carries the app id); the `.zip` copy may show none.
- The HireLoop tab can't sign in with Google (it opens the browser).
- Linux packages are x64 only (CI's runner is x64). The AppImage needs FUSE
  2 (`libfuse2`) to start by double-click; on Ubuntu 24.04 it may also need
  `--no-sandbox` or an AppArmor profile, which the `.deb` installs itself.
  The tray icon needs an AppIndicator host (GNOME needs its extension).
- Not run on a real Mac, Windows PC or Linux desktop by a person yet: CI covers the app's
  flows on both, but not Gatekeeper's and SmartScreen's first-run prompts,
  Keychain prompts on a user's Mac, a keyring unlock prompt or tray icon on a
  real Linux desktop, a server on another machine, or saving a file from the
  website.
