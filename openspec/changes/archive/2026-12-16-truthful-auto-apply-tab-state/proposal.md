## Why

An Auto Apply tab could say more than it knew. A posting its hiring system had closed stayed in the list. A state or a submit the server never received was forgotten. A tab hung on "filling" when the applicant's data could not be read. A page where nothing was filled, or only an email box, showed as Ready. A careers page around an embedded form reported before the form did.

## What Changes

- A posting the hiring system itself says is closed (Lever, Ashby, Greenhouse, Workable, Oracle) is reported to the server as closed. The tab's badge says so, and the tab leaves the web app's list.
- A fill state the server did not take is sent again with the next report. A submit the server did not take leaves the tab as it was and the badge says so.
- When the applicant's data cannot be read, the tab reports needs you instead of staying on filling. When the server cannot name the applicant, the tab still shows its state and the report is sent again later.
- A fill that touched no field counts as a page with no form. A fill where only an email box was filled counts as an account step. Neither is Ready.
- A page with an embedded form and no fields of its own waits 45 seconds before it reports, so the embedded form reports first.

## Impact

- `extension/src/queue.js`, `extension/src/background.js`, and the content scripts `fill.js`, `job.js` and `main.js`.
- The server already accepts the `closed` outcome on a job's finish call; no server change.
