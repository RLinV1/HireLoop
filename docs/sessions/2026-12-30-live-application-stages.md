# Live application stages (2026-12-30)

- Raymond saw Queued on the Jobs page for a job the Tracker already had as Applied.
- Cause: a list takes changes only from its own tab (`rememberStage`). The extension's submit goes from its tab to the server.
- Fix: `LiveStages` (`frontend/src/app/(seeker)/jobs/live-stages-watch.tsx`). It reads through a route handler, because server actions run one at a time and a repeated read would hold up a save.
- Decision: every 15 seconds and only while visible, plus at once when the tab is shown. A push channel would need a new service for the same result.

Left: watch it with the extension on the live site.
