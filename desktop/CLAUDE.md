# desktop/

HireLoop for Mac, Windows and Linux: one Electron app, built, packaged and
tested on all three in CI. **Its window is the HireLoop website, full size,
with nothing of the app's own around it** (Raymond, 2026-12-24: the desktop
app and the website look identical; `docs/app-parity.md`). So it has no copy
of any screen: Swipe is there only when it is on in the website's Settings >
Experimental Features. The app adds a tray icon, notifications, Open at
Login and a menu. It never fills or submits an application (the extension
does). How to use it: `README.md`.

Why Electron: one codebase for both systems, and Playwright drives it on
macOS, Windows and Linux runners, so every check runs on the system it is
for (Tauri's WebDriver doesn't run on macOS). The repo already builds with
Node and esbuild.

## Layout

- `src/core/`: plain TypeScript, no Electron: the address checks
  (`server-address.ts`, `web-address.ts`), what the tray says and when it
  notifies (`alerts.ts`), and when it looks. Everything with logic lives
  here, with a test in `test/`.
- `src/main/`: the main process. The window, the menu, the IPC handlers,
  settings, the website's view (`website.ts`), whether the system can
  encrypt the sign-in (`keeps-secrets.ts`), and the menu bar or tray icon
  with its background check (`tray.ts`).
- `src/tray/`: the icon's images: a template image for the Mac's menu bar
  (black on clear, 16 and 32 px) and a color one for Windows, made
  by `npm run favicon` like `assets/icon.png`.
- `src/preload/`: the window's only bridge to the main process.
- `src/shared/ipc.ts`: the bridge's contract.
- `src/renderer/`: the page under the website, seen only when there is no
  website to show: it asks for the address or says what went wrong. Plain
  DOM, no framework. Never add a screen here; add it to the website.
- `e2e/`: Playwright tests that drive the built app, and the stand-in
  website they run against (`stand-in.mjs`).
- `assets/icon.png`: the app icon, the Signature mark from
  `frontend/public/hireloop-icon.svg` at 1024 px, written by `npm run favicon`
  in `frontend/`; never edit it by hand. electron-builder makes the `.icns` and `.ico` from it.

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

- Unit tests (`test/`): addresses, the tray's words and notifications, when
  it looks next, the settings file, autostart, the one-look-at-a-time runner.
- End to end (`e2e/app.spec.ts`): the built app against `e2e/stand-in.mjs`
  (served under `/hireloop` too, `startStandIn(0, "/hireloop")`, for the last
  page and the tray's sign-out under a path):
  the website filling the window, links leaving the app (recorded by
  replacing `shell.openExternal`, never opened), refused addresses, the tray
  following the website's sign-in, its sooner retries (its timers recorded by
  wrapping `setTimeout` and fired by the test) (its labels are recorded by wrapping
  `Tray.prototype.setContextMenu`), a relaunch, Change Server, Appearance, a
  crash, a website that is down, a maximized window (skipped where the
  display has no window manager, as under xvfb) and contacting no other host.
- Against a real stack (`e2e/stack.spec.ts`,
  `.github/workflows/desktop-stack.yml`): the Compose stack seeded by
  `android/e2e/seed.py`. It signs in on the website's own page, checks the
  tray's counts against the API, checks that after Change Server the old
  refresh token is refused (and another device's still works), and keeps pictures of the main pages, light
  and dark. With `HIRELOOP_E2E_API` set, `npx playwright test` runs only
  these; without it, only the stand-in's. To run them yourself: start and
  seed the stack as the workflow does, then
  `HIRELOOP_E2E_API=http://127.0.0.1:8000 HIRELOOP_E2E_WEB=http://localhost:3000 HIRELOOP_E2E_EMAIL=... HIRELOOP_E2E_PASSWORD=... npx playwright test`.
- `HIRELOOP_DESKTOP_USER_DATA` points the app at its own data folder; the
  tests use a fresh one each time. `HIRELOOP_DESKTOP_SMOKE=1` makes the app
  quit as soon as its window has loaded, printing "HireLoop desktop ready";
  `npm run smoke` uses it on the packaged app, which Playwright can't drive
  (its fuses turn off the inspector).

## Rules

- **The website is the app.** `website.ts` loads it in a `WebContentsView`
  over the whole window:
  - it stays on the website's origin (`sameSite`); any other link, redirect
    or new window opens in the default browser (http and https), and an email link in the
    mail app (`isMailLink`: never one that names a file to attach);
  - its cookies are its own, apart from the user's browser; Change Server
    (and connecting to another address) first asks the website to end the
    session (`POST /api/sign-out`, `signOutAt` in `main.ts`, five seconds at
    most, ignored by an older website), then clears them;
  - no preload, no Node, no permissions but clipboard writes, and a
    certificate error is never overridden;
  - Electron's spell checker downloads dictionaries from Google, so it is
    off on Windows and Linux (the Mac's checker is local).
- **Google, LinkedIn and GitHub sign in through the browser.** When the view
  is about to leave for the sign-in service (`isProviderSignIn`), the app
  opens the website's `/app-sign-in` in the browser instead. Connect there
  opens `hireloop://signed-in?code=...`, and the view loads `/app-session`
  with that code and the verifier the app kept in memory
  (`core/web-sign-in.ts`, `docs/auth.md`). A link that answers no sign-in
  started here is ignored. Only the installed app takes the `hireloop` scheme.
- **The app holds no token.** Sign-in is the website's own page. The tray
  reads `GET /api/auto-apply-counts` on the website with that view's cookies
  (`readCounts` in `main.ts`): 401 is signed out (no session, or the API
  refused its token), and an older website without the route shows
  "Couldn't check your queue". The route answers only the two counts,
  `no-store`, and never passes on the API's error text.
- **Cookies are kept only where the system can encrypt them**: Keychain,
  DPAPI, and on Linux the desktop's keyring. A Linux desktop with no keyring
  gets Electron's fixed fallback key (`basic_text`), which protects nothing,
  so there the website runs in an in-memory session (`Website.partition`)
  and the sign-in lasts until quit.
- **One host, no redirects.** `parseServerAddress` takes `https://`
  anywhere and `http://` only for private addresses, never a user name,
  query or fragment. An address opens only after its `GET /api/session`
  answers as HireLoop's, with redirects refused.
- **The app's own page is locked down**: `sandbox`, `contextIsolation`, no
  Node, no `<webview>`, no new windows. It comes from the `hireloop-app://`
  protocol (`serveAppFile`), never `file://`, with a CSP that allows no
  inline script or style and no network. Every IPC handler checks the call
  came from that page and checks its argument. Text is set as text, never
  HTML.
- **Packaged builds flip Electron's fuses** (`electron-builder.yml`): no
  `ELECTRON_RUN_AS_NODE`, no `NODE_OPTIONS`, no `--inspect`, the app only
  from its `app.asar`, whose integrity is checked, and encrypted cookies.
- **The background check** looks at the queue's counts at start, ten
  minutes after the last look (1, 2, then 5 minutes after a look that
  couldn't reach the server, until one does: `core/backoff.ts`; an error
  answer waits the usual ten), when the window comes forward, and when the website moves to
  another page while signed out or to `/login` (`onMoved`). One look runs at
  a time; a look asked for during another runs once after it
  (`core/one-at-a-time.ts`). The window coming forward looks only when the
  last look was 30 s ago or more or failed (`core/freshness.ts`). A failed
  look keeps the counts and adds "Couldn't reach your server · last checked
  <time>" until a look works. A notification goes out only when the number of
  jobs that need the applicant goes up (never for the first look after
  sign-in), and only while Notify Me is on. The last notification is kept
  (one nobody holds can lose its click). Signing out clears the counts, the
  Dock badge and the last notification.
- **Window state**: its normal bounds (`getNormalBounds`) and whether it was
  maximized are saved on close; a maximized window opens maximized (on a
  hidden start, when the tray first opens it). A window placed off every
  screen opens at the default place.
- **Closing the window** keeps the app running while the tray icon exists
  (`statusIcon.inTray`), on every system. With no server saved there is no icon,
  so on Windows and Linux it quits. Starting the app again always opens the
  window (`second-instance`), the way back on a Linux desktop that draws no
  tray icon.
- **A website that didn't open** opens again by itself when a tray look reaches
  the server after one that couldn't (`TrayHooks.back`). A failed load looks at
  once, so that look sets the 1, 2, then 5 minute waits. It never reopens
  without a failed look first, or a page that can't load would load forever.
- **Crashes**: a crashed website page (`render-process-gone` in
  `website.ts`) shows the address form saying so, and Open HireLoop loads it
  again; the app's own page loads again by itself, at most once a minute so
  a crash at start can't loop.
- **Open at Login** (the tray menu) is the system's own login item, read
  back from it each time, so there is no setting of ours to fall out of
  step. Only the installed app offers it (`app.isPackaged`): from a dev or
  test Electron it would register that Electron. On Windows and Linux the login
  start passes `--hidden`, and on a Mac the system says so (`wasOpenedAtLogin`):
  the window waits for the tray icon. A Linux entry written before 2026-12-30
  has no `--hidden` until Open at Login is turned off and on. On Linux it is
  the desktop's autostart entry, `~/.config/autostart/hireloop.desktop`
  (`core/autostart.ts`, the path quoted as the Desktop Entry spec asks),
  starting the AppImage's own file when run from one (`APPIMAGE`).
- **The last page** (`src/core/last-page.ts`): a start opens the page the person
  left, kept in `settings.json`. Only the applicant's own pages, and only the
  path, never what follows `?`. Any other page, the sign-in page too, clears it,
  so the next person to sign in never opens someone else's. A page the website
  answers with an error opens `/go-home`. A new top-level website page needs its
  name in the list there. Every page's path is read under the server's own path
  first (`pathOnSite` in `core/web-address.ts`: `https://host/hireloop/login` is
  `/login`, one whole segment at a time, so `/hireloopx` is not under it), for
  the last page and for `onMoved`'s `/login` alike. A kept page opens only when it
  stays on the website's origin and under its path (`startPageAt`); a segment
  that reads as `.` or `..`, `%2e` included, is never kept.
- **Find in Page** (Edit > Find): Electron has no find bar, so the app's own page
  draws one and the website's view moves down 48 px under it (`FIND_BAR_HEIGHT`,
  the bar's height in `styles.css`). It is the one thing of the app's own beside
  the website, only while it is open. In Electron, `findNext: true` starts a new
  search and `false` goes on from the last match.
- **Light and dark** (View > Appearance: System, Light, Dark, kept in
  settings). It sets `nativeTheme.themeSource`, so every page in the app
  reports that theme through `prefers-color-scheme`: the website follows on
  its own default (System). A pick made in the website's account menu still
  wins there. The window's background before paint matches
  (`core/appearance.ts`). Playwright emulates a light page by default, so the
  e2e launches pass `colorScheme: null`.
- **Build-tool overrides** (`package.json` `overrides`): electron-builder
  26.18 still asks for tar 7, plist 3, and minimatch 10 and semver 7.7 in
  app-builder-lib and @electron/universal, which carry known advisories
  (dev dependencies, but they build the installers, so CI's desktop audit
  reads the whole lockfile). The overrides move them to tar 8.2.3, plist 5 and
  minimatch 11.0.31 (ESM packages with the same named exports, which Node 22
  can `require`) and semver 7.8.6. Run plain `npm audit` here after changing
  a dev dependency. A security pull request that moves one of these packages
  fails `npm ci` while the override still names the old range: raise the
  override instead (minimatch, 2026-12-30). Drop an override once
  electron-builder asks for that version itself; the desktop workflow's
  packaging on all three systems is what checks they still work.
- **`test-exclude` is overridden too**, here and in `extension/package.json`:
  c8 (test coverage) brings it with a glob and minimatch that carry known
  advisories. Drop it once `npm audit` stays clean without it.
- Colors are the web app's (`frontend/src/shared-ui/tokens.css`,
  `frontend/src/app/theme-dark.css`); `test/contrast.test.ts` measures them.
  The light `--line` is the website's `--color-border-surface`.
- Clean-room: WorkIt's own desktop app (`apply-agent/`, root `CLAUDE.md`) is
  another license and is never opened.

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
- **No auto-update** yet. The Release workflow uploads the unsigned
  installers to each GitHub Release (`.github/workflows/release.yml`,
  `desktop-apps`), and the website's Download page links to the newest; the
  links answer 404 for the minutes between a release and its uploads.
  Auto-update (electron-updater) needs signed builds on the Mac.
- **Open at Login with no server saved:** a login start with `--hidden`
  shows the window anyway, since the tray icon only appears once a server is
  saved (an app with neither would run with nothing on screen).
- **A pasted page address** (`https://host/jobs`) is checked as typed, then at
  its origin (`addressCandidates`), so it connects; a site under a path keeps
  its path.
- The website view needs no `plugins: true` for PDFs: Electron 45 shows a PDF
  in a frame with its built-in viewer as is (checked 2026-12-30 with a PDF in
  an iframe under xvfb).
- Windows shows notifications for the installed app (its Start menu
  shortcut carries the app id); the `.zip` copy may show none.
- A `.zip` copy moved after its first start keeps the old place in the
  `hireloop` link until it is started again.
- Linux packages are x64 only (CI's runner is x64). The AppImage needs FUSE
  2 (`libfuse2`) to start by double-click; on Ubuntu 24.04 it may also need
  `--no-sandbox` or an AppArmor profile, which the `.deb` installs itself.
  The tray icon needs an AppIndicator host (GNOME needs its extension).
- Not run on a real Mac, Windows PC or Linux desktop by a person yet: CI covers the app's
  flows on both, but not Gatekeeper's and SmartScreen's first-run prompts,
  Keychain prompts on a user's Mac, a keyring unlock prompt or tray icon on a
  real Linux desktop, a server on another machine, or saving a file from the
  website.
