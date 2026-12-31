## Why

Workday read a resume badly: it put the employer in the job title and gave the job another employer's name. That panel matched no saved job, so HireLoop left all of it alone, even with Replace What the Site Filled In on. Raymond asked for overwrite to win over whatever Workday puts there (2026-12-31).

## What Changes

- With Replace What the Site Filled In on, a Work Experience panel that matches no saved job becomes the next saved job that has no panel. Workday's words are cleared first, so nothing of the other job stays.
- Each box is marked to check, with the job Workday had there.
- A panel the applicant typed in, or any panel when the switch is off, is still left alone. So are Education and Websites panels that match nothing.

## Impact

Extension only: `workday.js`. No server, app or permission change.
