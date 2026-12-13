## Why

Raymond approved the Orbit mockups on 2026-12-13, and after the brand revamp (PR #119) asked for the app pages' layout from the Jobs mockup: jobs listed with score rings, and a "Why it fits" panel on the open job.

## What Changes

- **Sidebar:** unchanged. The mockup's labelled sidebar was tried and Raymond kept the compact rail at every width.
- **Job list:** a compact job card shows its match as the 48px ring at its right end, in place of the tile with the tier under the ring. The open job beside the list gives the tier and the reasons.
- **Why it fits:** the open job's match panel has a "Why it fits" heading over its ring, tier and reasons. The feed's large cards are unchanged.
- The mockup's score breakdown bars (meaning, skills, title, experience) are left out: the API returns one score and its reasons, and the panel shows no number it was not given.
- No change to fill or apply logic, the API, or any data.

## Impact

- `frontend/src/app/(seeker)/jobs/compact-job-card.tsx`, `match-rail.tsx`, `[jobId]/job-view.tsx`.
