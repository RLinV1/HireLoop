## Why

Several docs no longer matched the code. README.md and CLAUDE.md described the Android and iPhone apps as a website tab plus Swipe and statistics, though both have four tabs (Swipe, Auto Apply, Documents, Profile). `selfhost/.env.example` left out settings the Compose file reads. `DESKTOP_DOWNLOAD_URL` went through the env files, the Compose file, the web image and both deploy workflows, but no code read it: the website used a constant set to null, left from the upstream Mac app. `NO-PHONE-HOME.md` called the Download page inert though it links to GitHub releases. The CI page's Release row left out the desktop installers.

## What Changes

- README.md and CLAUDE.md name the four tabs of each phone app.
- `selfhost/.env.example` lists `FORWARDED_ALLOW_IPS`, `CONNECTOR_LOOPBACK_REDIRECTS`, `OLLAMA_VERSION` and `SCOUT_ENDPOINTS_LARGE`, `_SMALL` and `_SEARCH`, commented, with Compose's defaults.
- `DESKTOP_DOWNLOAD_URL` / `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL` are removed everywhere, with the constant and the two branches that could never show (the hero's Download for Mac and a Mac answer on the Auto Apply page).
- `NO-PHONE-HOME.md` lists the Download page's `github.com` links; `docs/ci.md`'s Release row names the installers.

## Impact

Docs, env templates, the web image's build arguments and two dead branches in `frontend/`. Nothing users see changes. An existing `selfhost/.env` with `DESKTOP_DOWNLOAD_URL` set keeps working; the value is ignored, as it already was.
