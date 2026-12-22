## 1. Shared logic

- [x] 1.1 `src/core`: API client (sign-in after the address check, refresh once, no redirects), address checks, swipe deck, statistics, card wording
- [x] 1.2 Unit tests for each (`node --test`)

## 2. The app

- [x] 2.1 Main process: window, menu, single instance, encrypted session file, settings, IPC with sender and argument checks
- [x] 2.2 HireLoop tab: the website in a view, kept to its origin, its own cookies, cleared on sign out
- [x] 2.3 Window: sign-in, Swipe (buttons, keys, drag, Date Posted, Undo), Statistics
- [x] 2.4 Packaging: electron-builder for Mac (dmg, zip; arm64, x64) and Windows (setup exe, zip; x64, arm64), fuses, icon

## 3. Tests and CI

- [x] 3.1 End-to-end tests with Playwright against a stand-in API and website
- [x] 3.2 `desktop.yml` on macOS, Windows and Linux runners, with a start of the packaged app and the packages as artifacts
- [x] 3.3 `desktop/` in the npm audit; version fields in Release Please

## 4. Docs

- [x] 4.1 `desktop/CLAUDE.md`, `desktop/README.md`, root `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `docs/ci.md`, `docs/releases.md`, `selfhost/NO-PHONE-HOME.md`
- [x] 4.2 Session note in `docs/sessions/`
