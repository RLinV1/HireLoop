## Why

The desktop app compared the website's page with `/login` and its own page names by the whole path. For a website served under a path (`https://host/hireloop`), every page starts with that path, so a sign-out there didn't show on the tray until the next timed look, and the last page was never kept or opened (issue #698).

## What Changes

- The app reads each page's path under the server's own path first, one whole segment at a time (`/hireloopx` is not under `/hireloop`).
- A remembered page opens only when it stays on the website's own origin and under its path; a segment that reads as `.` or `..` (`%2e` too) is never remembered.
- The e2e stand-in can be served under a base path, and one test runs the app against it.

## Impact

The desktop app only. Nothing changes for a website at the root of its host.
