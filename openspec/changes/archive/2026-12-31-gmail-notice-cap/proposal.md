## Why

Only the extension's own notice route (`POST .../gmail/notify`) took the daily cap on emails sent from a user's own Gmail. The emails that `finish` (a submit or a failure) and `fill` (a move into needs_you) send had no cap, and `finish failed` emailed on every call. An extension stuck in a retry loop, or a stolen token, could send thousands of emails from the user's Gmail, which can get the account suspended by Google.

## What Changes

- Every notice email from the user's own Gmail takes from the same daily cap (`GMAIL_NOTICE_DAILY_CAP`, 100). At the cap nothing is sent.
- `finish failed` emails only when the application moves into needs_you, as `fill` already did.

## Impact

`app/services/gmail.py` (`notify`) and the finish route. No migration, no change for the extension.
