## Why

Google has not approved the live site's Gmail permissions. People who connect see an "unverified app" warning, and only 100 can ever connect. Settings did not say so.

## What Changes

- On the live site, the Gmail row says that Google has not approved HireLoop yet, that it shows a warning, and that only 100 people can connect. The note goes away once the person connects with Google.
- Issue #520 records the known issue.

## Capabilities

### Modified Capabilities

- `gmail-updates`: adds the live site's note.

## Impact

The Gmail card in Settings only. No API change and no migration.
