## Why

On Auto Apply's Up Next, a queued job shows the resume it will go out with, worked out from the built and uploaded resume lists. When either list failed to load, the page read it as an empty list, so every queued row said "Choose Resume" while the run still sent the tailored or default resume (issue #282).

## What Changes

- The rule's pick is worked out in `ruleResume` (`auto-apply/resume-rule.ts`), which takes a failed list as unknown, not empty. A loaded built list still decides when it holds a tailored or default resume.
- A row whose pick hangs on a failed list says "Not Loaded" (it still opens the picker) in place of "Choose Resume", and a notice over Up Next says the resumes aren't loading, that the tailored or default resume still goes out, and offers Try Again.
- A default upload with no file name shows as "Uploaded Resume" rather than as Choose Resume.

## Impact

`frontend/src/app/(seeker)/auto-apply/(queue)/page.tsx`, `resume-rule.ts` (new, with tests), `up-next.tsx`, `queue-table.tsx`, `activity-list.tsx`. No API change.
