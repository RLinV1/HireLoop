# 2026-12-30: Ready-made images

Issue 603.

- The website had `NEXT_PUBLIC_*` values written into its build. They are now read when the web server starts (`frontend/src/lib/public-settings.ts`). Pages built ahead of time hold a placeholder, which `frontend/scripts/web-settings.mjs` fills in as the container starts. Making those pages dynamic would have slowed the live site.
- The normal Compose build uses the same path, so CI's stack job tests what a release publishes.
- A second Compose file, not a new default: `up --build` keeps working as it did.
- "Add to Chrome" on the public pages now always opens the setup page, which offers the Chrome Web Store when a link is set. Those pages are built ahead of time and cannot know it.

Left: after the first release with images, make both packages public on GitHub (`docs/releases.md`). The release jobs run for the first time at that release.
