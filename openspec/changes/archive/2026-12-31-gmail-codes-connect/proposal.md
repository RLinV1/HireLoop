# Gmail codes: Connect once, then a switch

## Why

Raymond, connected with Google, turned Fill Verification Codes From Gmail off and on again and was sent back to Google. The server took "may read Gmail" from the stage suggestions switch, which the live site does not offer. He also asked for a Connect button in place of a switch that opens Google.

## What Changes

- The server saves whether Google lets HireLoop read Gmail (`gmail_connections.can_read`), apart from the switches.
- Without that permission the setting shows Connect. With it, the setting is a switch that never opens Google.
- When Google takes the permission back, Connect shows again.

## Impact

- `backend/` (migration `b7d3e9f1a426`), `frontend/` Settings > Notifications. The extension uses the same route and needs no change.
