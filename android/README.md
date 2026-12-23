# HireLoop for Android

HireLoop on your phone: the whole web app, plus swiping on matches and
statistics. The Chrome extension still does the applying.

- **HireLoop**: the HireLoop website itself, every page the web app has
  (Home, Jobs, Applications, Auto Apply, Resumes, Cover Letters, Profile,
  Settings and the rest), in its phone layout. Links that leave HireLoop (an
  employer's application form, for instance) open in your phone's browser.
  Files the website makes, like a resume PDF, are saved to Downloads.
- **Swipe**: your best matches from the Jobs page, one card at a time, best
  first. Swipe right (or press the check) to add the job to your auto-apply
  queue. Swipe left (or press the cross) to skip it, so it never comes back.
  **Undo** takes back the last swipe.
- **Statistics**: how many jobs you applied to (and in the last 7 days),
  what is in the queue, what you started, how many heard back, your interview rate, a chart of
  applications per week and where every application stands.

The app never fills or submits an application. Queued jobs are filled by the
HireLoop extension on your computer (Auto Apply in the web app, or the side
panel), and you review and submit each one there.

Only jobs that auto apply can fill are dealt (the same matches the web app's
Auto Apply batch uses), only ones with no application yet, and, as on the
Jobs page, only ones posted in the last two weeks. The **Date Posted** chips
over the deck (Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks) narrow
it the way the Jobs page's filter does. **Filters** picks Location, Role,
Workplace (On-Site, Hybrid, Remote), Job Type, Experience, a minimum
Salary (by the hour or the year), Start Date and Sponsors Visas, as on the
Jobs page, and the app remembers them.

The app follows your phone's dark mode, and so does the HireLoop tab's
website when its theme is set to System.

Each card shows the company's logo when your HireLoop server has its
website's icon (the same one the Jobs page shows), and its first letter
otherwise.

The app follows your phone's dark mode, and so does the HireLoop tab's
website when its theme is set to System.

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
   Typed without `http://` or `https://`, a home address gets `http://`
   and any other gets `https://`.
   From the Android emulator, your computer is `http://10.0.2.2:8000`.
2. Sign in with your HireLoop email and password (an applicant account). If
   you signed up with Google, set a password in the web app first.

The phone must reach the API: on the same Wi-Fi as a home server, or over
`https://` for a server on the internet.

The **HireLoop** tab opens the website your server names (its `WEB_URL`). A
self-hosted stack's default is `http://localhost:3000`, which a phone can't
reach, so the app uses your API's host with the website's port instead
(`http://192.168.1.20:3000` for the example above). If the page doesn't
open, the tab asks for the website's address. The website has its own
sign-in: sign in there once with your email and password. Signing in with
Google doesn't work inside an app, so use a password.

If the app opens while your server is off or your phone is offline, it
says it can't reach HireLoop and keeps you signed in: press **Try again**
once the server is back. If your session ends at the server (you signed out
everywhere, or it expired), the app asks you to sign in again.

Your session's tokens are kept encrypted on the phone (Android Keystore),
and left out of backups and phone-to-phone transfers. **Sign out** on the Statistics tab ends the session
on the server too, and signs the HireLoop tab out of the website.
