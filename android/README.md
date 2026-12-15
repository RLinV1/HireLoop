# HireLoop for Android

A companion to HireLoop's web app and Chrome extension, for your phone.

- **Swipe**: your best matches from the Jobs page, one card at a time, best
  first. Swipe right (or press the check) to add the job to your auto-apply
  queue. Swipe left (or press the cross) to skip it, so it never comes back.
  **Undo** takes back the last swipe.
- **Statistics**: how many jobs you applied to (and in the last 7 days),
  what is in the queue, how many heard back, your interview rate, a chart of
  applications per week and where every application stands.

The app never fills or submits an application. Queued jobs are filled by the
HireLoop extension on your computer (Auto Apply in the web app, or the side
panel), and you review and submit each one there.

Only jobs that auto apply can fill are dealt (the same matches the web app's
Auto Apply batch uses), and only ones with no application yet.

## Install it

There is no store listing. Each pull request and each push to `main` that
changes `android/` builds a debug APK:

1. Open the **Android app** workflow run on GitHub (the pull request's
   Checks tab, or Actions > Android app) and download the
   **hireloop-android-debug** artifact. It is a zip with `app-debug.apk`
   inside.
2. Copy `app-debug.apk` to your phone and open it. Android asks you to allow
   installs from that app (your browser or file manager) the first time.

Or build it yourself with the Android SDK: `./gradlew :app:assembleDebug`,
then `adb install app/build/outputs/apk/debug/app-debug.apk`.

Android 8.0 (API 26) or newer.

## Sign in

1. Enter your HireLoop **API** address, the same one the extension uses,
   such as `http://192.168.1.20:8000` on your home network, or your
   `https://` address. Plain `http://` works only for private addresses
   (home network, `localhost`, `.local`); anything else needs `https://`.
   From the Android emulator, your computer is `http://10.0.2.2:8000`.
2. Sign in with your HireLoop email and password (an applicant account). If
   you signed up with Google, set a password in the web app first.

The phone must reach the API: on the same Wi-Fi as a home server, or over
`https://` for a server on the internet.

Your session's tokens are kept encrypted on the phone (Android Keystore),
and left out of backups. **Sign out** on the Statistics tab ends the session
on the server too.
