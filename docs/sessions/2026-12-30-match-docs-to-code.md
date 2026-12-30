# 2026-12-30: docs matched to the code

- `README.md` layout table and root `CLAUDE.md`: the Android and iPhone apps
  have four tabs, Swipe, Auto Apply (Submit for me and the statistics),
  Documents and Profile (`HireLoopApp.kt`'s `Tab`, `AppModel.swift`'s `Tab`).
  They said a website tab plus Swipe and statistics.
- `selfhost/.env.example`: commented entries, with Compose's defaults, for
  `FORWARDED_ALLOW_IPS`, `CONNECTOR_LOOPBACK_REDIRECTS`, `OLLAMA_VERSION` and
  `SCOUT_ENDPOINTS_LARGE`, `_SMALL` and `_SEARCH` (those three were named in a
  comment only).
- `DESKTOP_DOWNLOAD_URL` removed: `.env.example` (both), Compose, the web
  image, `deploy.yml`, `deploy-gcp.yml`, `selfhost/README.md`,
  `backend/CLAUDE.md`, `NO-PHONE-HOME.md` and the public-variable list in
  `security-config.test.ts`. No code read it; the website used
  `DESKTOP_DOWNLOAD_URL = null` in `lib/auto-apply-desktop.ts`, left from the
  upstream Mac app. That constant went too, with the two branches it hid:
  the hero's Download for Mac and a Mac answer on the Auto Apply page.
  Wiring it up instead would have put an app promo back on Home, which #509
  took off (2026-12-28). The real downloads are `lib/desktop-app.ts`.
- `NO-PHONE-HOME.md`: the Download page is not inert. Its links go to this
  repo's latest GitHub Release and the phone apps' READMEs on `github.com`,
  now a row in the third-party table, opened only when pressed.
- `docs/ci.md`: the Release row names the extension zip and the desktop
  installers.

`desktop/` files were left alone (another pull request words them).
