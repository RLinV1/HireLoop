# Lighter live updates (2026-12-30)

- #644 (live stages) and #629 (the light stages read) were built side by side, so #644 went in with the full list read.
- `readApplicationStages` (`auto-apply/applications.ts`) answers null when the read fails. `getApplicationStages` still answers an empty list for the buttons. The live route uses the first: an empty list there would show every job as taken out of the Tracker.

Left: nothing known.
