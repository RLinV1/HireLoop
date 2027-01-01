# HireLoop for Android

HireLoop on your phone: swiping on matches, Auto Apply's settings and
statistics, and the website's documents and profile. The Chrome extension
does the applying. Four tabs at the bottom:

- **Swipe**, the main screen: your best matches from the Jobs page, one card
  at a time, best first. Swipe right (or press the check) to add the job to
  your auto-apply queue. Swipe left (or press the cross) to skip it, so it
  never comes back. **Undo** takes back the last swipe.
- **Auto Apply**: the two switches of the website's Settings >
  Auto Apply (**Auto Apply**, off until you agree to what it does, and **Submit
  for Me**, on until you turn it off), then your statistics: how many jobs you applied to (and in the
  last 7 days), what is in the queue, how many heard back, your interview
  rate, a chart of applications per week and where every application stands.
- **Documents**: the website's Resumes and Cover Letters pages.
- **Profile**: the website's Profile page, with who is signed in and
  **Sign out** above it.

Documents and Profile are the website itself in its phone layout, so every
other page of the web app is a link away. Links that leave HireLoop (an
employer's application form, for instance) open in your phone's browser.
Files the website makes, like a resume PDF, are saved to Downloads.

The app never fills an application itself. Queued jobs are filled by the
HireLoop extension on your computer (Auto Apply in the web app, or the side
panel). It runs only after you allow Auto Apply. With **Submit for
Me** on, the extension submits them; any form with a CAPTCHA or a question it
couldn't answer waits for you there.

Only jobs that auto apply can fill are dealt (the same matches the web app's
Auto Apply batch uses), only ones with no application yet, and, as on the
Jobs page, only ones posted in the last two weeks. The **Date Posted** chips
over the deck (Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks) narrow
it the way the Jobs page's filter does. **Filters** picks Location, Role,
Workplace (On-Site, Hybrid, Remote), Job Type, Experience, a minimum
Salary (by the hour or the year), Start Date, Sponsors Visas and Show AI
Training Gigs (hidden unless it is on), as on the
Jobs page, and the app remembers them.

Each card shows the company's logo when your HireLoop server has its
website's icon (the same one the Jobs page shows), and its first letter
otherwise.

The app follows your phone's dark mode, and so do the Documents and Profile
tabs' website when its theme is set to System.

## Install it

There is no store listing. Download `HireLoop-android.apk` from the newest
[release](https://github.com/RLinV1/HireLoop/releases/latest) on your phone and
open it. Android asks you to allow installs from that app (your browser or file
manager) the first time. A release without that file was made before the app
had its own signing key.

If you installed a debug build before, uninstall it first: Android refuses an
update signed with another key. You then sign in again.

### A test build

For trying a change only. A debug build lets anyone with your unlocked phone
and a cable read the app's files, your sign-in included. Each pull request and
each push to `main` that changes `android/` makes one:

1. Open the **Android app** workflow run on GitHub (the pull request's
   Checks tab, or Actions > Android app) and download the
   **hireloop-android-debug** artifact. It is a zip with `app-debug.apk`
   inside.
2. Copy `app-debug.apk` to your phone and open it.

Or build it yourself with the Android SDK: `./gradlew :app:assembleDebug`,
then `adb install app/build/outputs/apk/debug/app-debug.apk`.

Once HireLoop's signing key is set up (`docs/releases.md`, "The Android
app"), each push to `main` that changes `android/` also keeps the signed
release build as the **hireloop-android-release** artifact. Prefer it to the
debug one: it can't be debugged, and it installs over a release.

Android 8.0 (API 26) or newer.

## Sign in

1. Enter your HireLoop **API** address, the same one the extension uses,
   such as `http://192.168.1.20:8000` on your home network, or your
   `https://` address. Plain `http://` works only for private addresses
   (home network, `localhost`, `.local`); anything else needs `https://`.
   Typed without `http://` or `https://`, a home address gets `http://`
   and any other gets `https://`.
   From the Android emulator, your computer is `http://10.0.2.2:8000`.
2. Sign in with your HireLoop email and password (an applicant account), or
   press **Sign In on the Website** to use Google, LinkedIn or GitHub there.
   Press **Connect** on the page that follows and you are back in the app,
   signed in.

The phone must reach the API: on the same Wi-Fi as a home server, or over
`https://` for a server on the internet.

The **HireLoop** tab opens the website your server names (its `WEB_URL`). A
self-hosted stack's default is `http://localhost:3000`, which a phone can't
reach, so the app uses your API's host with the website's port instead
(`http://192.168.1.20:3000` for the example above). If the page doesn't
open, the tab offers **Try again** and **Change address**. Pull a page down
from its top to reload it. If you signed
in on the website, the app signs these tabs in for you. If you signed in
with a password, the website has its own sign-in: sign in there once with
your email and password. Google doesn't work inside an app.

If the app opens while your server is off or your phone is offline, it
says it can't reach HireLoop and keeps you signed in: press **Try again**
once the server is back. If your session ends at the server (you signed out
everywhere, or it expired), the app asks you to sign in again.

Your session's tokens are kept encrypted on the phone (Android Keystore),
and left out of backups and phone-to-phone transfers. **Sign out** on the Profile tab ends the session
on the server too, and signs the Documents and Profile tabs out of the website.
