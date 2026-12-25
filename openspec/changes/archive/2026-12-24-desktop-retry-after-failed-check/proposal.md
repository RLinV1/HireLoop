## Why

The tray looked at the server every ten minutes even after a look failed, so "Couldn't reach your server" could stay up to ten minutes after the network was back (issue #302).

## What Changes

- After a failed look the tray tries again in 1, then 2, then every 5 minutes, and goes back to ten once a look works.

## Impact

- `desktop/` only. A server that is down gets at most one look every 5 minutes more than before.
