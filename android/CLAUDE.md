# android/

The Android app. Four bottom tabs: Swipe, the main screen (right: queue
for auto apply; left: skip), Auto Apply (the Auto Apply and Submit for Me
switches, and the statistics), Documents and Profile (the website's
own pages in an in-app view, with Sign out over Profile). It never fills or
submits an application itself; the extension does. Its own code talks to one host, the HireLoop API its user
typed; the in-app view shows one site, the HireLoop website. How to use it:
`README.md`.

## Layout

- `core/`: plain Kotlin on the JVM, no Android. The API client
  (`HireLoopApi`), the address checks (`ServerAddress`, and `WebAddress`
  for the website), the website's sign-out (`WebSignOut`), the swipe deck's state (`SwipeDeck`), the
  website's filter list (`AppContract`), the statistics (`Stats`) and the card's wording
  (`JobFormat`), the Auto Apply tab's switches (`AutoApplyPanel`), and the
  deck's unsent swipes and Undo kept on the phone (`SavedSwipes`).
  Everything with logic lives here, so it is unit tested on
  any machine.
- `app/`: the Android app (Jetpack Compose). Screens, the view model and the
  encrypted session store. Keep logic out of it: it is only built in CI.

## Commands

```bash
./gradlew :core:test -Phireloop.coreOnly=true   # no Android SDK needed
./gradlew :core:test :app:assembleDebug         # with the SDK (ANDROID_HOME)
```

`-Phireloop.coreOnly=true` leaves `app` out of the build
(`settings.gradle.kts`). Without it, Gradle needs the Android SDK and
Google's Maven repository (`dl.google.com`), which some sandboxes block.
CI (`.github/workflows/android.yml`) runs both, keeps the debug APK as
the run's artifact and builds the release, so a shrinking error shows
there. On `main`, once the key is in the secrets, it signs the release and keeps it as
`hireloop-android-release`; pull requests never get the key and build it
unsigned. The Release workflow signs one for each release (`docs/releases.md`, "The Android app").
`scripts/check-release-apk.sh` fails either when Android could debug the
release, when it lost `app-contract.json`, or when a signed one carries
Android's debug key.
The release build is shrunk but keeps its class names
(`app/proguard-rules.pro`). The version comes from
`.release-please-manifest.json`; never set it by hand.

## Emulator tests

`app/src/androidTest/` drives the real app on an Android emulator against a
real HireLoop stack: sign-in (wrong password, a session that survives a
relaunch, Sign out), a saved session when the server can't be reached at
launch (Try again, Sign out) and one the server ends mid-session, swiping
right and left and Undo, the buttons, Date Posted, the Filters (kept across
a relaunch), Swipe as the main screen with its four tabs, the Auto Apply
tab's statistics, the Documents tab signing in to the website, a rotation
keeping its page, dark mode and a font size keeping its page and what was
typed, a recreated activity opening the same pages again, a pull down that reloads it, Back on another tab, a server that goes away after
sign-in (the app signs in through `Relay`, a port the test closes: the
swipe comes back on top and Undo stays), Undo after the app closes, and a
swipe a killed app never sent (sent at the next launch). `.github/workflows/android-emulator.yml` runs them:

1. starts the Compose stack with no `jobs` service, so the only postings are
   the seeded ones, and `AUTH_AUTOCONFIRM=true`;
2. `e2e/seed.py` imports a small feed (Greenhouse postings 1, 9, 20 days
   old), signs up a throwaway applicant whose bank matches them, gives it
   three applications (applied, interviewing, rejected), and writes the
   email and password to `$GITHUB_ENV` (masked);
3. runs `:app:connectedDebugAndroidTest` with those as instrumentation
   arguments: `apiUrl` (`http://10.0.2.2:8000`, the runner from inside the
   emulator), `webUrl`, `email`, `password`.

To run them yourself: start the stack the same way, run
`python3 android/e2e/seed.py` (it prints the accounts), start an emulator,
and pass the same `-Pandroid.testInstrumentationRunnerArguments.*`. Without
`apiUrl` every test is skipped.

The tests read the server's answers with `core`'s `HireLoopApi` to check
what a swipe did, and put the deck back after each test. A node they need
to find by something other than its text has a `testTag` (`swipe-card`,
`tile:<label>`, `stage:<label>`); keep those when the screens change.

## Rules

- **The API is the source of truth.** The app reads
  `GET /applicants/{id}/auto-apply/matches` (only jobs auto apply fills, with
  no application yet), queues with `POST /applicants/{id}/applications`,
  skips with `POST .../applications/{job_id}/pass`, and undoes with the
  matching `DELETE`s (`backend/app/routers/auto_apply.py`). Statistics are
  worked out from `GET /applicants/{id}/applications/stages` (every stage; a
  server without it answers 422 and the app reads the full list); there is
  no stats route. A new count belongs in `core/Stats.kt` with a test.
- **The web app's wording and grouping win.** Statistics counts a saved job
  as In progress, as the Tracker does
  (`frontend/.../applications/tracker-stage.ts`). `shared/parity-cases.json` holds the
  examples, which `ParityTest`, the iPhone app and the website all run.
- **Sign-in is the extension's**: `POST /autofill/session`,
  `/session/refresh`, `/session/logout`, after `GET /autofill/config` says
  the address is HireLoop. The applicant id is `GET /auth/me`'s `id`.
  **Sign In on the Website** opens the phone's browser at `/app-sign-in` and
  trades the code in the `hireloop://signed-in` link that comes back
  (`docs/auth.md`). The verifier waits in `Settings`, since Android may stop
  the app while the browser is open, and only the link's code is trusted:
  the server comes from what the app saved, never from the link.
- **One host, no redirects.** `ServerAddress` takes `https://` anywhere and
  `http://` only for private addresses, never a user name, query or
  fragment. An address typed with no scheme gets `http://` on a private
  address and `https://` elsewhere, as the extension's `normalizeServer`
  does. `ServerAddress`, `WebAddress` and `WebSignIn` parse with OkHttp's
  `HttpUrl`, never `java.net.URI`: URI gives no host for a name with `_`
  (`http://my_server:8000`), which the website tabs, iPhone and desktop
  accept (#697). The IPv6 ranges (`::1`, `fe80:`, `fc`, `fd`) count only
  for a host with a `:`, so `fdnas` is a home name. The cases are in
  `shared/parity-cases.json` (`server_addresses`). The OkHttp client follows no redirect, since one would carry the
  bearer token to another host. Cleartext is allowed in the manifest only so
  a home server works; `ServerAddress` is the gate.
- **Errors are sentences, never crashes.** `HireLoopApi` turns every
  network failure into `Unreachable` (one sentence; OkHttp's words are only
  the cause) and every answer it can't decode into an `ApiException`
  (`UNREADABLE`), so a caller that catches `IOException` catches all of it.
  An uncaught exception in `viewModelScope` closes the app: anything that
  can throw something else must catch it.
- **A saved session outlives a server that can't be reached.** At launch,
  a server that doesn't answer shows the Offline screen (Try again, Sign
  out) with the session kept, never the sign-in screen. Only a refused
  refresh token (`HireLoopApi`'s `onSignedOut`) or a 401 from `/auth/me`
  sends the app to sign-in.
- **One client per sign-in.** The view model wraps the encrypted store in a
  `ClientSessionStore` for each `HireLoopApi` it makes and retires it on
  sign-out or when a new client takes over, so a request still in flight
  from the old client reads as signed out: it can never send the next
  sign-in's tokens to the old server or clear them. A read that writes the
  view model's state when it lands (the filter lists, the website address,
  the contract) checks `api === client` first. `leave()` clears the saved
  session itself (`sessions.save(null)`), since the retired store no longer
  writes.
- **Tokens stay on the phone**: `EncryptedSharedPreferences`,
  `allowBackup="false"`, and `res/xml/data_extraction_rules.xml`, which
  leaves everything out of cloud backups and phone-to-phone transfers
  (Android 12 transfers ignore `allowBackup`). A store the phone can't
  decrypt is cleared and made again (the user signs in again), never a crash
  at launch. Never log a token or put one in a crash message.
  The sign-in password lives in `remember`, never `rememberSaveable`, so it
  never reaches the activity's saved state.
- **A swipe is optimistic**: the card leaves at once. A network failure puts
  it back on top with the reason; a 404 (closed, or a job auto apply can't
  fill) drops it with the server's sentence. Undo only takes back a swipe
  that changed the job's stage (`SwipeDeck`), so it never removes a job that
  was already queued or applied. Server writes go one at a time, in the
  order of the swipes (`SwipeDeck`'s `writes` mutex): a fast second swipe
  waits for the first, and Undo waits for them all, so it takes back the
  last one. What Undo takes back (`lastChange`) is kept under that mutex,
  so a swipe that changes nothing (it failed, or the job was already
  queued) leaves Undo on the change before. A new deck (`restart`, a new
  Date Posted or filter) waits for the writes too, so a job just swiped is
  never dealt again. A newer statistics read cancels the one in flight.
  A swipe reads the statistics again only while the Auto Apply tab shows.
  A refill that read the server while a swipe was on its way never marks
  the deck done (a page of jobs just swiped looks like "no more"); the
  swipe's landing refills again, and the empty deck shows the spinner
  while `DeckState.writing` is above 0. A refill asked for while another
  filled the deck reads nothing. A failed load keeps its reason
  (`DeckState.loadError`) on the empty deck after the snackbar goes, until
  a load works.
- **Unsent swipes and Undo outlive a kill** (`core/SavedSwipes.kt`, #287).
  The deck saves the swipes on their way and what Undo takes back as they
  change, in the encrypted session store (`EncryptedSessionStore.deck`),
  for one server and applicant (another's is dropped unread). Its first
  `load` sends the unsent ones again, in order, before it deals (their jobs
  are never dealt again), and offers that Undo for a day after the last
  change (#350: an older card shows an old title or salary). It then says
  "Sent 2 swipes from before." (#348), counting only the ones it sent, and
  nothing when it sent none. Before it
  sends one again it reads the job's application (`DeckSource.stage`, #349):
  a job that has one keeps it, since the swipe had arrived or the user
  changed the job on the website since. A job taken off the queue there has
  no application, so its swipe is sent again. One that still fails comes back on top. A swipe cancelled before its write
  ended stays saved. Swipes and Undo run in the app's own scope
  (`SwipeSender`), not the screen's, so Back closing the app doesn't cancel
  them; the next open waits up to 5 seconds for them, then cancels the rest,
  so two decks never write the saved copy at once. Sign-out (`leave`) retires and clears
  it, so a late landing can't save it again.
- **Back in front** (the activity's start after a stop, `HireLoopApp`'s
  `LifecycleEventEffect`): an empty deck with nothing coming
  (`DeckState.needsReload`) loads again, and the Auto Apply tab, when it
  is showing, reads its numbers and switches again
  (`AppViewModel.cameBack`), as iOS does. Cards on the deck stay.
- **A card leaves once.** `SwipeableCard`'s `leaving` lets the first of a
  drag, a button press or a TalkBack action fly it out and ignores the
  rest, drags included. A button press names the card it was made on. A
  card put back on top bumps `DeckState.returns`, which keys the top card,
  so it is drawn afresh in the middle, never where it flew out to.
- **A flick swipes early** (`core/SwipeGesture`, the website's `throwWay`):
  past 30% of the card's width, or at least 32 dp at 0.5 dp/ms or more over
  the last 100 ms. A quick pull back never swipes. Change the numbers in the
  website's `swipe/card.ts` and both phone apps together.
- **The card's title and facts scroll with its highlights**, so a long title
  or large text never pushes View posting off the card.
- **TalkBack**: the top card has two custom actions (Add to the auto-apply
  queue, Skip this job), the same words as the buttons; the card under it
  and the company's letter are hidden; a "Why It Fits" line reads
  "Meets: ..." or "Doesn't meet: ...".
- **Auto Apply's switches** (`core/AutoApplyPanel.kt`): one save at a
  time (a second tap while one is on its way does nothing), sending only
  the switch that changed, since the server keeps the rest; a read that overlapped a save is dropped, so it can't flip a
  switch back, and so is a read that a newer read overtook (as iOS's);
  sign-out drops whatever is on its way.
- **A rotation, dark mode or a font size keeps the activity.** `MainActivity`
  handles size, orientation, `uiMode`, `fontScale` and font weight changes
  itself (`android:configChanges` in the manifest), so the website tabs'
  WebViews, a form half filled in one, their history and a file being picked
  survive (#695); Compose redraws for the new size, theme and font. What
  Compose can't redo is done by hand: `WindowColors` (`ui/Theme.kt`)
  recolors the status bar and the window, which the XML themes set only at
  start, and `WebScreen` sets each view's `textZoom` to the font size, as a
  view made then would have it. Don't drop a value from that list: Android
  would recreate the activity. When it still does (a new language), each
  tab's pages and history are kept in the view model (`keptPages`,
  `WebHolder.keep`), in memory only, never the activity's saved state, and
  open again in the new views; the page itself reloads.
- **Back:** on Documents or Profile it steps back through the website's
  pages, only the current website's: when the address changes, the new
  site's first page to load clears the view's history
  (`WebHolder.historyOf`, #697), so Back never shows the old site; on any tab but Swipe it then goes to Swipe, the main screen; there
  it closes the app.
- **Four tabs, kept simple** (Raymond, 2026-12-23: "the bottom tabs should
  be how we go to different views", "simplicity is the best"): Swipe,
  Auto Apply, Documents, Profile, the same as on iOS. A new screen joins
  one of them before it gets a fifth tab. Auto Apply's switches
  (`AutoApplySwitch`) are the website's Settings > Auto Apply, word for word.
- **Turning Auto Apply on asks first** (`AutoApplyPermission`): the same list the
  website shows. Nothing is saved until the person agrees. Change its words with
  `frontend/src/app/(seeker)/auto-apply/permission.tsx`.
- **Times are the phone's.** A posting's time with an offset counts on the
  phone's calendar (`JobFormat.posted`, `Stats`), never by its UTC date.
- **Every web app screen is the website's, not a copy.** The Documents and
  Profile tabs (`app/.../ui/WebScreen.kt`, each with a WebView of its own,
  opened on `/resumes` and `/profile`) load the website, so a page
  added to `frontend/` reaches the phone with no change here. Native screens
  are only for what a phone does better (swiping). The view:
  - stays on the website's origin (`WebAddress.sameSite`); any other link
    opens in the phone's browser, and the view opens no new windows;
  - keeps the website's own Supabase sign-in in its cookies, apart from the
    app's API session. When the view lands on `/login`, an app signed in on
    the website hands it a session through `/app-session`, at most once a
    minute; a password sign-in is refused there (D28), so its tabs keep the
    website's own sign-in; Sign out first sends those cookies to the
    website's `POST /api/sign-out` in the background (`core/WebSignOut`, 5
    seconds, no redirect), so that session ends at the server too, as the
    desktop app's does (#694), and removes the app's downloads still waiting
    in DownloadManager, which carry the cookies (`WebScreen.download`). It then
    clears those cookies, the web storage and the view's
    disk cache (`AppViewModel.clearWebCache`), and destroys the view. A
    website that is off changes nothing: Sign out never waits for it;
  - has no `addJavascriptInterface`. Saving a file the website builds as a
    `blob:` link (`lib/save-file.ts`) goes through an androidx.webkit web
    message listener and a document-start script, both limited to the
    website's origin and the main frame. A `blob:` file a frame shows (View
    Resume's PDF in an `<iframe>`, which a web view can't draw and leaves
    blank, #696) is reported by that script's frame watcher, or by the view's
    downloads, and read by a script the app runs in the page (`showBlob`),
    only for a blob of the website's own origin, one ask at a time; it comes back
    through the same listener with a random token for that one ask, within a
    minute, once; a message with any other token is dropped. A PDF is saved
    to Downloads and opened in the phone's PDF app; showing it again opens
    the same copy;
  - allows no file or content access, no mixed content, no third-party
    cookies, and cancels on any certificate error;
  - survives a gone renderer (`onRenderProcessGone` returns true): the dead
    view is destroyed and `WebHolder.renders` keys a new one, which opens
    the tab's page again. Returning false would close the app.
- **Pull to reload asks the page first** (`core/PullToReload.kt`). The website
  scrolls inside its `<main>`, so the web view itself always says it is at the
  top: `SwipeRefreshLayout` would reload the page each time someone scrolls
  back up. A script answers whether anything under the finger is scrolled
  down, is a dialog or a field, or drags by itself.
- **The website comes from `GET /autofill/config`'s `web_url`**, the
  server's `WEB_URL`. A loopback `web_url` (the self-host default) becomes
  the API's host with the website's port (`WebAddress.guess`); the user can
  type another.
- **Date Posted, the Filters dialog and the names on a card come from the
  website's own list** (`docs/app-parity.md`): the server's
  `GET /app-contract`, kept in the phone's settings, else the copy in
  `core/src/main/resources/` (written by `node shared/sync.mjs`, never by
  hand). `AppContract` reads it and `DeckFilters` holds the picks by query
  name, so a new choice or filter needs no app change. Only a new kind of
  filter does: until then the app skips it. A list the server names
  (`options_from`) also needs its values' pattern in
  `JobFilter.serverTakes`, or the API answers 422. Not Auto Apply Supported:
  `matches` deals only postings auto apply can fill, so it would change
  nothing.
- **Logos come from the user's own server only**: `HireLoopApi.logo` asks
  `GET /company-logos/{domain}` with no token, takes only an `image/*`
  answer up to the server's own 512 KB cap, and checks the domain against
  the server's `DOMAIN` pattern first. `Logos.kt` decodes it at most 192 px
  a side (and nothing claiming over 4096 x 4096 pixels) and keeps it, or
  "none", in memory until sign-out; a load that failed (no connection, a
  5xx) is asked again after a minute (`FailedLoads`). The tile is white in both themes, as
  the website's.
- The app's colors are the web app's, light and dark
  (`frontend/src/shared-ui/tokens.css`, `frontend/src/app/theme-dark.css`):
  `ui/Theme.kt`'s `LightBrand` and `DarkBrand`, read through `Brand`. The
  light `Brand.Line` is `--color-border-surface`, a card's outer edge. The
  app follows the phone's dark mode, as the website's System choice follows
  the computer; `res/values-night/themes.xml` gives the window a dark theme,
  which the website tabs' web views pass to the website as
  `prefers-color-scheme: dark`. Draw cards and tiles with `Brand.Panel`,
  never a fixed white. In dark, no one purple holds 4.5:1 both for words and
  under white words: `colorScheme.primary` is the words' purple and
  `Brand.Indigo` the fill, so give every filled `Button`
  `colors = brandButtonColors()`.

## Open

- The cards draw only the server's own copy of a company's icon
  (`GET /company-logos/{domain}`), never the employer's uploaded `logo_url`
  or Brandfetch, which are other sites; a company with no `company_domain`
  or no icon there shows its letter.
- The deck's Salary has the Jobs page's presets only, a minimum; the Jobs
  page's typed minimum and maximum aren't offered (a saved typed minimum
  still shows, to turn off).
- After a password sign-in the website tabs can't use Google (Google refuses
  web views); Sign In on the Website has no such limit.
- Files the website saves are written by MediaStore on Android 10 and up,
  and to the app's own Downloads folder on 8 and 9.
- No store listing. The emulator tests run the debug build, so try the signed
  one on a phone after changing a library or `app/proguard-rules.pro`.
- The emulator tests can't cover Google sign-in, picking or saving files,
  installing the APK on a phone, a server on another machine, or moving to
  a new phone; those still need a real phone.
