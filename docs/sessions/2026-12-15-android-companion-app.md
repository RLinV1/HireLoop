# 2026-12-15: Android companion app (swipe and statistics)

## What changed

- Raymond asked for an Android app, mainly "to check statistics and to like
  do the job right swipe left, right like in hinge dating which would put it
  in the auto apply queue". Applying stays in the extension. He asked for it
  in its own folder on its own branch.
- `android/`: Kotlin and Jetpack Compose. `core/` (plain JVM) holds the API
  client, the swipe deck, the statistics and the card wording, with unit
  tests; `app/` is the Compose UI. `android/CLAUDE.md` has the rules.
- Backend: `POST` and `DELETE /applicants/{id}/applications/{job_id}/pass`,
  the left swipe and its Undo. A pass saves the existing `skipped` stage, so
  the matches (which leave out every job with an application) drop it. No
  migration.
- `.github/workflows/android.yml`: core tests and a debug APK artifact.
- Then Raymond asked that the app "should have the same thing as the
  regular app": its first tab, HireLoop, is the website itself in an in-app
  view (`ui/WebScreen.kt`), so every web app page is there and new ones
  arrive with no app change. And, after PR #138, "Match them in Android":
  `main` is merged in, so the deck keeps to the two-week window, and it has
  the Jobs page's Date Posted chips (`core/DatePosted.kt`).

## Decisions

- Swipe right is `POST /applicants/{id}/applications`, the same as a job's
  Auto Apply button, so the extension's queue (`GET .../applications/next`)
  fills it with no change on the extension's side.
- Left swipe needed a route: `finish skipped` only takes queued jobs, and
  `PUT .../stage` refuses skipped. A pass on a job that already has an
  application past saved keeps its stage.
- The deck is the Auto Apply matches (`GET .../auto-apply/matches`), not the
  whole Jobs page, because a right swipe can only queue a job auto apply
  fills.
- Statistics are worked out on the phone from the applications list; no new
  stats route.
- The app signs in like the extension (`/autofill/session`), so a Google
  sign-up needs a password set first, as for the extension.
- Logic lives in `core/` because this cloud sandbox can't reach
  `dl.google.com` (no Android SDK, no Google Maven). `core`'s tests ran
  here; `app/` is only compiled in CI.

- The whole web app is the website in a WebView, not a native copy of
  each screen: about 25 seeker pages (the resume editor among them) would
  each need rebuilding and keeping in step, and the website already has a
  phone layout. The website keeps its own sign-in; the `/app-session`
  hand-over isn't used because the API gives web-view codes only to the
  desktop app's sessions (D28).
- A file the website builds as a `blob:` download reaches the phone's
  Downloads through an androidx.webkit message listener limited to the
  website's origin, never `addJavascriptInterface`.

## Left

- Not tried on a real phone or against a running stack yet.
- The HireLoop tab can't sign in with Google; a password works.
- No deck filters beyond Date Posted, no company logos, no release signing.

## Pick up

`cd android && ./gradlew :core:test -Phireloop.coreOnly=true`; the APK is
the **hireloop-android-debug** artifact of the Android app workflow.
