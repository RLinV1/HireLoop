## Why

One failed look for an emailed verification code, a timeout or a 5xx answer, ended the watch on that page, and the person might not notice.

## What Changes

- After a 5xx answer or a lost connection the extension looks again after 10 seconds, then every 20, still inside the same 2 minutes.
- The panel says Still looking for your code meanwhile.
- A 409 (the switch is off), a 429 (too many tries) and a sign-out still end it.

## Impact

The extension only. The server is asked less often while it fails, never more.
