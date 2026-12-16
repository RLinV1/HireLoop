## Why

The 2026-12-16 audit of the web app found links and API paths built from values the page doesn't check:

- Five links out render an address from the API as it is: Apply Now (`jobs/apply-button.tsx`), the Apply menu's posting link (`jobs/apply-split-button.tsx`), the job page's posting links (`jobs/[jobId]/description.tsx`), Tailor's Open Application button (`jobs/[jobId]/tailor/ready-to-apply.tsx`), and a written answer's named fact (`auto-apply/answers/page.tsx`). Profile links already go through `safeHref`; these did not. React 19 blocks `javascript:` itself, but the rule here is that the page checks.
- Server actions put ids into API paths with `encodeURIComponent`, which leaves `.` and `..` as they are, so an id of `..` reached the route above it. The company logo route does the same with a domain. `downloadResumeFile` put any `format` into its path.

## What Changes

- `lib/path-segment.ts`: `externalHref` (http or https, no user name or password, localhost allowed for practice forms) and `pathSegment` (`encodeURIComponent`, with `-` for an empty value, `.` and `..`).
- The five links use `externalHref`; a value it refuses renders without a link.
- `encodeId`, `resumePath` and the company logo route use `pathSegment`; `downloadResumeFile` takes `docx` or `tex` only.

## Impact

- `frontend/src/lib/path-segment.ts` and its test (new), `lib/applicant-call.ts`, `lib/resume-actions.ts`, `lib/built-resume-actions.ts`, `app/company-logos/[domain]/route.ts`, the five pages above, `frontend/CLAUDE.md`.
- No API change.
