## Why
Pressing Auto Apply queued the job first and asked for the permission after. Not Now left the button at Queued, with a line that Auto Apply is off.

## What Changes
- A job's Auto Apply button and Add Jobs ask first, and queue only when the user allows it.
- Not Now leaves the job out of the queue.

## Impact
`frontend/src/app/(seeker)/auto-apply/auto-apply-button.tsx` and `add-jobs-dialog.tsx`. Jobs already queued stay.
