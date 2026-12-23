## Why

Raymond asked for HireLoop apps for the Mac and Windows ("start working on the mac app and the windows app"). The desktop app gives the same companion the Android app does, in a window beside the browser where the extension applies: the whole website, swiping on matches to fill the auto-apply queue, and statistics.

## What Changes

- New `desktop/` folder: one Electron and TypeScript app for macOS and Windows. It signs in like the extension and the Android app, shows the HireLoop website in its HireLoop tab (other sites open in the default browser), deals the applicant's auto-apply matches as cards (right or the Right arrow queues, left or the Left arrow skips, Undo or U takes back the last swipe, Date Posted narrows the deck) and shows statistics worked out from the applications list. It never fills or submits an application; Open Auto Apply in your browser hands over to the extension.
- Its tokens stay in the main process, encrypted with the system's store (Keychain, DPAPI). The window is sandboxed, served from its own protocol with a strict CSP, and its bridge checks every call. Packaged builds flip Electron's security fuses.
- CI: `.github/workflows/desktop.yml` type-checks, runs the unit tests and the built app's end-to-end tests (Playwright against a stand-in API), packages the app unsigned and starts the package, on macOS, Windows and Linux runners. The Mac `.dmg`/`.zip` and Windows setup `.exe`/`.zip` are the run's artifacts. `ci.yml`'s npm audit covers `desktop/` too.
- Release Please writes the HireLoop version into `desktop/package.json` and its lockfile, so the app shows the release it came from.

Out of scope: code signing and notarizing (they need paid Apple and Windows certificates), publishing packages with releases, auto-update, a tray or menu bar icon, Google sign-in inside the app, company logos on cards, deck filters beyond Date Posted.

Pull request: `feat(desktop): HireLoop app for Mac and Windows`.

## Impact

- Desktop: `desktop/` (new). No server change: it uses the routes the Android app uses.
- CI and release: `.github/workflows/desktop.yml` (new), `ci.yml` (audit matrix), `release-please-config.json`.
- Docs: `desktop/CLAUDE.md`, `desktop/README.md`, root `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `docs/ci.md`, `docs/releases.md`, `selfhost/NO-PHONE-HOME.md`, a session note.
