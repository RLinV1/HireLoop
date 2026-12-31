## Why

A switch in Settings saved the moment it was pressed, so a wrong press took effect with no way to change your mind. Raymond asked that a change in Settings be confirmed in a modal, or discarded.

## What Changes

- A changed switch or pick in Settings waits for Save Changes, in a bar at the foot of the modal, with Discard beside it.
- Closing Settings with unsaved changes asks "Save Your Changes?" with Save Changes, Discard and Keep Editing.
- A link can open Google straight away for Fill Verification Codes From Gmail, for the extension to use.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `website-navigation`: how Settings saves.
- `auto-apply-settings`: Submit for Me waits for Save Changes.
- `gmail-updates`: the link that opens Google for verification codes.

## Impact

The website's Settings, and the Windows and Mac app, which now asks before a reload loses unsaved changes. No API change and no migration.
