# 2027-01-01: The desktop app under a website served at a path

- Issue #698 (found in the 2026-12-31 audit): `onMoved` in `desktop/src/main/main.ts` and `core/last-page.ts` compared the page's whole path with `/login` and the app's page names. With a website served under a path (`https://host/hireloop`), a sign-out didn't show on the tray until the next ten-minute look, and the last page was never kept or opened.
- **Built:** `pathOnSite` in `desktop/src/core/web-address.ts` takes the server address's own path off a page's path, only as a whole segment (`/hireloopx/login` is not under `/hireloop`), and answers null for another site or a page of the host outside the path. `onMoved` reads `/login` and `/` through it, and `lastPageOf` keeps the page through it.
- **Security:** a kept page opens only through `startPageAt`, which checks that the address it builds still reads as the same page under the site's path. `parseLastPage` now also refuses a segment that decodes to `.` or `..` (`%2e%2e`, which URL() resolves) and `gmail%2Dfinish`, so a hand-edited `settings.json` can't send the first page outside the path.
- **Tests:** unit tests for `pathOnSite`, `lastPageOf` and `startPageAt`. The e2e stand-in takes a base path (`startStandIn(0, "/hireloop")`: every route under it, 404 outside, the cookie's Path set to it), and one e2e test runs a relaunch onto the last page and a sign-out against it, and checks nothing outside `/hireloop/` was asked for.

**Not checked here:** the e2e tests and the typecheck need Electron and Playwright, which weren't installed in this workspace; CI runs them on macOS, Windows and Linux.

**Left:** the website view's `sameSite` still lets the view move to another path on the same host (another app there); that is as before and out of this change.
