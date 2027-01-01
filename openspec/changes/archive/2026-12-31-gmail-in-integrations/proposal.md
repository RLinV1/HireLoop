# Connect Gmail in Integrations

## Why

The Gmail connection sat at the bottom of Settings > Notifications. Raymond pointed out that it is an integration, that only verification codes need it on the live site, and asked for an order for the switches.

## What Changes

- Gmail is connected and disconnected in Settings > Integrations, first in the list, with a line on what it is used for.
- Notifications holds only switches, verification codes first. Without the permission, that row asks the person to connect in Integrations.

## Impact

- `frontend/src/app/(seeker)/settings/`. No API change and no migration. The extension's address still works.
