## Why

Filters hid every job whose posting doesn't state the detail: with On-Site,
Hybrid and Remote all picked, more than half the jobs were gone. Cards left
white gaps for missing details, some logos were a blur, and a submitted tab
stayed open when it was alone in its window.

## What Changes

- Filters keep jobs that don't state the detail; Strict Filters in All Filters hides them, off by default.
- A job card and a job's page say which details are not listed.
- Simplify and Jobright move into the Job Site filter; the Source filter goes.
- Company icons are kept at their largest size, and ones too small to read give way to initials.
- The resume loading popup shows an estimated percentage.
- The Resumes list loses its Target Job column; the job reads under the name.
- A submitted queue tab closes even when it is alone in its window.

## Impact

`backend/` (job filters, company logos), `frontend/`, `extension/`. No migration.
