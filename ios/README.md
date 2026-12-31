# HireLoop for iOS

HireLoop on your iPhone or iPad: swiping on matches, Auto Apply's settings
and statistics, and the website's documents and profile. The Chrome
extension does the applying. Four tabs at the bottom:

- **Swipe**, the main screen: your best matches from the Jobs page, one card at a time, best
  first. Swipe right (or press the check) to add the job to your auto-apply
  queue. Swipe left (or press the cross) to skip it, so it never comes back.
  **Undo** takes back the last swipe. The **Date Posted** chips (Past 24
  Hours, Past 3 Days, Past Week, Past 2 Weeks) and **Filters** (Location,
  Role, Workplace, Job Type, Experience, Salary, Start Date, Sponsors Visas,
  Show AI Training Gigs)
  narrow the deck the way the Jobs
  page's filters do.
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
employer's application form, for instance) open in Safari. Files the
website makes, like a resume PDF, open in the share sheet, where **Save to
Files** keeps them.

The app never fills an application itself. Queued jobs are filled by the
HireLoop extension on your computer, once you allow Auto Apply; with **Submit for
Me** on, it submits them, and a form with a CAPTCHA or a question it couldn't
answer waits for you there. Only jobs auto apply can fill are dealt, only ones with no
application yet, and only ones posted in the last two weeks.

iOS 17 or newer. The app follows your iPhone's light or dark setting, and so
does the website in the Documents and Profile tabs, unless you picked Light or Dark there.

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
2. Sign in with your HireLoop email and password (an applicant account), or
   press **Sign In on the Website** to use Google, LinkedIn or GitHub there.
   Press **Connect** on the page that follows and you are back in the app,
   signed in.

The **HireLoop** tab opens the website your server names (its `WEB_URL`). A
self-hosted stack's default is `http://localhost:3000`, which a phone can't
reach, so the app uses your API's host with the website's port instead
(`http://192.168.1.20:3000` for the example above). If the page doesn't
open, the tab offers **Change address**. If you signed
in on the website, the app signs these tabs in for you. If you signed in
with a password, the website has its own sign-in: sign in there once with
your email and password. Google doesn't work inside an app.

Your session's tokens are kept in the iPhone's Keychain, on this device
only: they don't sync to iCloud or move to a new phone. **Sign out** on the
Profile tab ends the session on the server too, and signs the Documents and
Profile tabs out of the website. If your server can't be reached when the app
starts, it says so and offers **Try again**, keeping you signed in.
