# Extension: Submit for me after a second fill, retries, sign-out

- A second injection of `main.js` while a fill ran replaced `ns.autoSubmit` with a closure that never submits. `run()` now sets it after its guard.
- `confirmSubmit` puts the pending submit back when tracking fails (`keepPending`), unless a newer submit took its place or a sign-out happened meanwhile.
- `clearSession` removes `followed`. `busyTabs` stays: it holds only timestamps, expires after 5 minutes, and keeps a restart from cutting a fill short.

**Skipped:** the panel's "This helper never submits" line was already changed on main by #525.
