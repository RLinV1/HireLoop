# HireLoop for iOS

HireLoop on your iPhone or iPad: the whole web app, plus swiping on matches
and statistics. The Chrome extension still does the applying.

- **HireLoop**: the HireLoop website itself, every page the web app has, in
  its phone layout. Links that leave HireLoop (an employer's application
  form, for instance) open in Safari. Files the website makes, like a
  resume PDF, open in the share sheet, where **Save to Files** keeps them.
- **Swipe**: your best matches from the Jobs page, one card at a time, best
  first. Swipe right (or press the check) to add the job to your auto-apply
  queue. Swipe left (or press the cross) to skip it, so it never comes back.
  **Undo** takes back the last swipe. The **Date Posted** chips (Past 24
  Hours, Past 3 Days, Past Week, Past 2 Weeks) and **Filters** (Location,
  Role, Workplace, Job Type, Experience, Salary, Start Date, Sponsors Visas)
  narrow the deck the way the Jobs
  page's filters do.
- **Statistics**: how many jobs you applied to (and in the last 7 days),
  what is in the queue, how many heard back, your interview rate, a chart of
  applications per week and where every application stands.

The app never fills or submits an application. Queued jobs are filled by the
HireLoop extension on your computer, and you review and submit each one
there. Only jobs auto apply can fill are dealt, only ones with no
application yet, and only ones posted in the last two weeks.

iOS 17 or newer. The app follows your iPhone's light or dark setting, and so
does the website in the HireLoop tab, unless you picked Light or Dark there.

## Install it

There is no App Store listing, and CI builds are unsigned, because signing
needs an Apple developer account. Two ways to run it:

1. **With a Mac and Xcode** (free Apple ID is enough): `brew install
   xcodegen`, then in `ios/` run `xcodegen generate` and open
   `HireLoop.xcodeproj`. Pick your own team under Signing & Capabilities,
   plug in your phone and press Run. A free Apple ID's builds stop opening
   after 7 days; run it again from Xcode to renew.
2. **The unsigned build from CI**: each pull request and each push to `main`
   that changes `ios/` runs the **iOS app** workflow. Its **hireloop-ios**
   artifact holds `HireLoop-unsigned.ipa`, which a sideloading tool that
   signs with your own Apple ID can install, and `HireLoop-simulator.zip`
   for the iOS Simulator (`xcrun simctl install booted HireLoop.app`).

## Sign in

1. Enter your HireLoop **API** address, the same one the extension uses,
   such as `http://192.168.1.20:8000` on your home network, or your
   `https://` address. Plain `http://` works only for private addresses
   (home network, `localhost`, `.local`); anything else needs `https://`.
   The first time, iOS asks to let HireLoop find devices on your local
   network: allow it for a home server.
2. Sign in with your HireLoop email and password (an applicant account). If
   you signed up with Google, set a password in the web app first.

The **HireLoop** tab opens the website your server names (its `WEB_URL`). A
self-hosted stack's default is `http://localhost:3000`, which a phone can't
reach, so the app uses your API's host with the website's port instead
(`http://192.168.1.20:3000` for the example above). If the page doesn't
open, the tab offers **Change address**. The website has its own sign-in:
sign in there once with your email and password. Signing in with Google
doesn't work inside an app, so use a password.

Your session's tokens are kept in the iPhone's Keychain, on this device
only: they don't sync to iCloud or move to a new phone. **Sign out** on the
Statistics tab ends the session on the server too, and signs the HireLoop
tab out of the website. If your server can't be reached when the app
starts, it says so and offers **Try again**, keeping you signed in.
