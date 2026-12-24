## Why

Raymond wants the Auto Apply choices "on the actual app", on by default, and the swipe deck on the website as an experimental feature that users tick on in Settings ("the tick on is for experimental features"). The server and the extension already keep and act on the settings; the website has to show them.

## What Changes

- Settings > Auto Apply: Submit for Me and Tick Terms Boxes switches, both on until turned off.
- Settings > Experimental Features: a Swipe switch, off until turned on.
- Auto Apply > Swipe, a tab shown only with Swipe on: one match at a time, right to queue, left to skip, Undo.
- One line over the queue says what Auto Apply does for the user, with a link to change it.
- An application's page lists the boxes ticked for it.
- The Privacy Policy and Terms say what the extension now does.

Pull request: `feat(frontend): Auto Apply settings, experimental Swipe tab`.

## Impact

- `frontend/src/app/(seeker)/settings/`, `auto-apply/`, `applications/[jobId]/`, `(landing)/privacy`, `(landing)/terms`, `lib/auto-apply-settings*.ts`, `docs/screens.md`.
