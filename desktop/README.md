# HireLoop for Mac, Windows and Linux

HireLoop as a desktop app: the whole web app, plus swiping on matches and
statistics. The Chrome extension still does the applying.

- **HireLoop**: the HireLoop website itself, every page the web app has
  (Home, Jobs, Applications, Auto Apply, Resumes, Profile, Settings and the
  rest). Links that leave HireLoop, such as an employer's application form,
  open in your default browser. Files the website makes, like a resume PDF,
  are saved where you choose.
- **Swipe** (experimental, off until you turn on **Swipe** in the website's
  Settings > Experimental Features; the phone apps have it always): your best
  matches, one card at a time, best first. Press the
  check, the Right arrow key, or drag the card right to add the job to your
  auto-apply queue. Press the cross, the Left arrow key, or drag left to skip
  it, so it never comes back. **Undo** (or the U key) takes back the last
  swipe. The **Date Posted** chips (Past 24 Hours, Past 3 Days, Past Week,
  Past 2 Weeks) and **Filters** (Location, Role, Workplace, Job Type,
  Experience, Salary, Start Date, Sponsors Visas) narrow the deck the way the Jobs page's filters do, and the app
  remembers them.
- **Statistics**: how many jobs you applied to (and in the last 7 days), what
  is in the queue, how many heard back, your interview rate, a chart of
  applications per week and where every application stands.

The app itself never fills or submits an application. Jobs you add to the
queue are filled by the HireLoop extension in Chrome (Auto Apply in the web
app, or the side panel). With **Submit for Me** on (the website's Settings >
Auto Apply, on until you turn it off), the extension submits a form once
nothing on it is left for you; a form with a CAPTCHA, an account to make or a
question for you waits for you there. **Open Auto Apply in your browser**
under the deck takes you there.

The HireLoop icon in the menu bar (Mac) or the notification area (Windows)
shows how many jobs are in your queue and how many need you, and opens the
app on any screen. When a job needs you (Auto Apply stopped at a question
only you can answer), HireLoop sends a notification, and on a Mac the Dock
icon shows the count. Turn notifications off with **Notify Me When Jobs Need
Me** in the icon's menu. The app looks every ten minutes, and when you
bring its window forward (at most every 30 seconds, unless you swiped
since). If it can't reach your server, the menu says so and shows when it
last checked, until a look works again. On a Mac, closing the window leaves HireLoop in
the menu bar; quit it from the icon's menu or with Cmd+Q. **Open at Login**
in the icon's menu starts HireLoop when you sign in to your computer, so
the notifications keep coming; on Windows it then waits in the notification
area until you open it.

**View > Appearance** picks System, Light or Dark for the whole app,
the HireLoop website inside it included. System follows your computer.

The keyboard: Cmd+1, Cmd+2 and Cmd+3 (Ctrl on Windows) switch between
HireLoop, Swipe (when it's on) and Statistics, and Cmd+R reloads the website.

## Install it

There is no store listing yet, and the apps aren't signed with an Apple or
Microsoft certificate, so each system asks once before it opens them. Each
pull request and each push to `main` that changes `desktop/` builds them:

1. Open the **Desktop app** workflow run on GitHub (the pull request's Checks
   tab, or Actions > Desktop app) and download **hireloop-desktop-mac**,
   **hireloop-desktop-windows** or **hireloop-desktop-linux**.
2. **Mac**: open `HireLoop-<version>-mac-arm64.dmg` (Apple silicon) or
   `-mac-x64.dmg` (Intel) and drag HireLoop to Applications. The first time,
   macOS says it can't check the app: open System Settings > Privacy &
   Security and press **Open Anyway** next to HireLoop (or Control-click the
   app and pick Open).
3. **Windows**: run `HireLoop-<version>-windows-setup.exe` (it installs the
   right one for your PC; `-x64-setup.exe` and `-arm64-setup.exe` are each
   alone). SmartScreen says it doesn't know the app: press **More info**,
   then **Run anyway**. The `.zip` is the same app with no installer.
4. **Linux** (x64): on Ubuntu, Debian and their relatives, install
   `HireLoop-<version>-linux-amd64.deb` (`sudo apt install ./HireLoop-…deb`);
   HireLoop is then in your applications and `hireloop` starts it. Anywhere
   else, `HireLoop-<version>-linux-x86_64.AppImage` runs as it is: mark it
   executable (`chmod +x`) and open it. It needs FUSE 2 (`libfuse2` or
   `libfuse2t64`); on Ubuntu 24.04 an AppImage may also need
   `--no-sandbox`, which the `.deb` doesn't. Your session is kept in your
   desktop's keyring (GNOME Keyring or KWallet); with none, you sign in
   again each time you open the app. The tray icon needs an AppIndicator
   host (on GNOME, the AppIndicator extension).

Or build it yourself: `cd desktop && npm ci && npm run build && npm run dist`
(on the system you're building for).

macOS 12 or newer; Windows 10 or newer; Linux on x64.

## Sign in

1. Enter your HireLoop **API** address, the same one the extension uses:
   `http://localhost:8000` when the stack runs on this computer, something
   like `http://192.168.1.20:8000` for a server on your home network, or your
   `https://` address. Plain `http://` works only for this computer and
   private addresses; anything else needs `https://`.
2. Sign in with your HireLoop email and password (an applicant account). If
   you signed up with Google, set a password in the web app first.

The **HireLoop** tab opens the website your server names (its `WEB_URL`).
When that is `http://localhost:3000` but the API is on another machine, the
app uses the API's host with the website's port instead. If the page doesn't
open, the tab asks for the website's address. The website has its own
sign-in: sign in there once with your email and password. Signing in with
Google opens your browser instead, so use a password in the app.

Your session's tokens are kept encrypted by the system (the Keychain on a
Mac, your Windows account's data protection) and never reach a web page.
**Sign out** ends the session on the server too, and signs the HireLoop tab
out of the website.
