## Why

After Auto Apply pressed Submit, a thank-you page with words HireLoop did not know left the job on Ready. The timer that should turn it to Needs you ran in the page, so it ended when the page moved on. A Ready job stays in the queue, so the next run could open it and send the same application twice.

## What Changes

- The service worker follows the press too. If no page said the application went in, the job shows Needs you and says to look for a confirmation before submitting again.
- HireLoop remembers each job whose Submit it pressed until the site confirms it, and never presses it again, in a new tab or after Chrome restarts. It does not press at all when it cannot record the press.
- More thank-you wordings count as submitted. Words about a later or earlier application ("Once you've applied", "If you've applied in the last 6 months") no longer do.

## Impact

Extension, and one new reason on the website's Auto Apply page. No API change and no migration.
