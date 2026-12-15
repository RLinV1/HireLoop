# android/

The Android companion app. It swipes on matches (right: queue for auto
apply; left: skip) and shows statistics on the applications. It is a
**client of the API only**: it never fills or submits an application, and
it talks to one host, the HireLoop API its user typed. How to use it:
`README.md`.

## Layout

- `core/`: plain Kotlin on the JVM, no Android. The API client
  (`HireLoopApi`), the address check (`ServerAddress`), the swipe deck's
  state (`SwipeDeck`), the statistics (`Stats`) and the card's wording
  (`JobFormat`). Everything with logic lives here, so it is unit tested on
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
CI (`.github/workflows/android.yml`) runs both and keeps the debug APK as
the run's artifact.

## Rules

- **The API is the source of truth.** The app reads
  `GET /applicants/{id}/auto-apply/matches` (only jobs auto apply fills, with
  no application yet), queues with `POST /applicants/{id}/applications`,
  skips with `POST .../applications/{job_id}/pass`, and undoes with the
  matching `DELETE`s (`backend/app/routers/auto_apply.py`). Statistics are
  worked out from `GET /applicants/{id}/applications` (every stage); there is
  no stats route. A new count belongs in `core/Stats.kt` with a test.
- **Sign-in is the extension's**: `POST /autofill/session`,
  `/session/refresh`, `/session/logout`, after `GET /autofill/config` says
  the address is HireLoop. The applicant id is `GET /auth/me`'s `id`.
- **One host, no redirects.** `ServerAddress` takes `https://` anywhere and
  `http://` only for private addresses, never a user name, query or
  fragment. The OkHttp client follows no redirect, since one would carry the
  bearer token to another host. Cleartext is allowed in the manifest only so
  a home server works; `ServerAddress` is the gate.
- **Tokens stay on the phone**: `EncryptedSharedPreferences`, and
  `allowBackup="false"`. Never log a token or put one in a crash message.
- **A swipe is optimistic**: the card leaves at once. A network failure puts
  it back on top with the reason; a 404 (closed, or a job auto apply can't
  fill) drops it with the server's sentence. Undo only takes back a swipe
  that changed the job's stage (`SwipeDeck`), so it never removes a job that
  was already queued or applied.
- The app's colors are the web app's (`frontend/src/shared-ui/tokens.css`):
  `ui/Theme.kt`'s `Brand`.

## Open

- Company logos aren't drawn (a letter stands in); drawing `logo_url` needs
  an image loader and a decision on fetching third-party images.
- No filters on the deck yet (location, visa, role): `matches` takes the
  Jobs page's filters as query parameters when they are wanted.
- No release signing or store listing; CI builds a debug APK only.
- `app/` has no instrumented or UI tests.
