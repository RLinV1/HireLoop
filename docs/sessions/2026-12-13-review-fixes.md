# 2026-12-13 Review fixes (queue skip, frame check, practice step)

From the HireLoop review Raymond asked for. Raymond: "yep do those".

## What changed
- `extension/src/queue.js`: a job on a site the extension may not open is skipped and stays queued; the next job opens. The "press Allow" error is raised only when no job could open. Test in `queue.test.js`.
- `extension/src/background.js`: `frameAllowed` refuses page requests from a frame that is neither the tab's own site nor a known hiring system (`HIRING_HOSTS`). Test in `security.test.js`.
- Onboarding: `PRACTICE_READY = false` in `steps.ts`. The wizard ends on the Claude page with Find Jobs, and `?step=practice` goes to /jobs, since the extension has no practice batch yet.

## Decisions
- The mock `/company` dashboard was not removed: `proxy.ts` already sends every business path to /coming-soon (KAN-239).

## Left
- Build the practice batch in the extension, then set `PRACTICE_READY` to true.
- Frontend checks run here: typecheck, prettier, onboarding tests. Full frontend suite and build run in CI.
