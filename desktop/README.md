# HireLoop for Mac, Windows and Linux

The HireLoop website in its own window. It looks and works exactly as it does
in your browser, and a change to the website shows up here with no update to
install.

The app adds:

- An icon in the menu bar (Mac) or notification area (Windows, Linux) that
  shows how many jobs are in your Auto Apply queue and how many need you.
- A notification when a job needs you. Turn it off with **Notify Me When Jobs
  Need Me** in the icon's menu. On a Mac, the Dock icon shows the count.
- **Open at Login** in the icon's menu, so the notifications keep coming. The
  window stays closed until you open it from the icon.
- **View > Appearance**: System, Light or Dark.
- **The last page**: the app opens on the page you left, while you are still
  signed in.
- **Edit > Find** (Cmd+F or Ctrl+F): finds text on the page.
- **File > Change Server**: signs you out (the session ends on the server
  too) and asks for another address.

Links that leave HireLoop, such as an employer's application form, open in
your default browser, and email links in your mail app. Files the website makes, like a resume PDF, are saved
where you choose. Swiping on matches is experimental: turn it on in the
website's Settings > Experimental Features.

The app never fills or submits an application. The HireLoop extension in
Chrome does that; **Open Auto Apply** in the icon's menu takes you there.

Closing the window leaves HireLoop running behind its icon in the menu bar or
notification area, so the count and the notifications keep coming. Quit it from
the icon's menu, with Cmd+Q on a Mac, or with File > Quit. If your Linux desktop
shows no icon, start HireLoop again to bring the window back.

## Install it

There is no store listing yet, and the apps aren't signed with an Apple or
Microsoft certificate, so each system asks once before it opens them. The
website's **Download** page (`/download`) has the newest release's
installers, as does each GitHub release from the first after 0.17.0. Each pull
request and each push to `main` that changes `desktop/` builds them:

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

1. Enter the address where you open HireLoop in your browser:
   `http://localhost:3000` when it runs on this computer, something like
   `http://192.168.1.20:3000` for a server on your home network, or your
   `https://` address. Plain `http://` works only for this computer and
   private addresses.
2. Sign in on HireLoop's own page. Google, LinkedIn and GitHub open your
   browser: sign in there, press **Connect**, and the app signs in too.

If you used an older version of the app, you may need to enter the address
and sign in once more. That version asked for the API's address (port 8000);
this one asks for the website's (port 3000).

Your sign-in is encrypted by your system. On a Linux desktop with no keyring
it lasts until you quit the app.
