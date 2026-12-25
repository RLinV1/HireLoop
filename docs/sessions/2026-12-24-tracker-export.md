# Tracker CSV export (issue #330)

**Changed:** Export CSV on the Tracker, built in the browser
(`applications/export-csv.ts`, `export-button.tsx`).

**Decisions:** no new endpoint. No Last Updated column (no such date in the
data). Link is empty for a closed posting, as on the Tracker.

**Apps:** read from code only, not run on a device. Android hands `blob:`
downloads to the app (`WebScreen.kt`), iOS takes them as downloads
(`WebHolder.swift`), and the desktop app leaves Electron's own save dialog.

**Left:** try it in the browser at 375 px, light and dark, and in the apps.
