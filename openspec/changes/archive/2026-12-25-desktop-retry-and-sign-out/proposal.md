## Why

After a failed background check the tray waited the full ten minutes, so "Couldn't reach your server" could stay up long after the network was back (issue 302). File > Change Server only forgot the website's cookies here: the session stayed alive at the server. And the counts route answered 502, with the API's own error text, when the API refused a token, so the tray showed a failure instead of Signed out.

## What Changes

- The tray looks again after 1, 2, then 5 minutes while looks can't reach the server, and goes back to ten minutes once one works.
- Change Server, and connecting to another address, ask the website to end the session (new `POST /api/sign-out`, local scope) before clearing the cookies.
- `GET /api/auto-apply-counts` answers 401 when the API refuses the token and never passes on the API's error text.

## Impact

- `desktop/`, `frontend/src/app/api/auto-apply-counts/`, `frontend/src/app/api/sign-out/`. No API or database change.
