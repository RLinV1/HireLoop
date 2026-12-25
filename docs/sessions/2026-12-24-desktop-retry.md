# 2026-12-24: the desktop tray retries sooner

Issue #302. After a failed look the tray waits 1, 2, then every 5 minutes
(`desktop/src/core/retry.ts`) instead of ten. Each look sets the timer for the
next, so a look asked for by the window coming forward also restarts the wait.

Left: the waits are unit tested; nobody watched the tray through a real outage.
