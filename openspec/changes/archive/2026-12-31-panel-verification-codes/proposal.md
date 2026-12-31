## Why

The panel's Email Notifications card said On while the website's verification codes switch was off, and its button did not ask Google for permission. Raymond asked for that setting to be Fill Verification Codes From Gmail.

## What Changes

- The panel's Settings has Fill Verification Codes From Gmail, the same switch as the website's.
- Turning it on opens Google's sign-in, through the website, in a small window. Turning it off saves in the panel.
- The Email Notifications card is removed. The emails stay on the website.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-autofill`: the setting that replaces the email card.

## Impact

The extension only. No API change and no migration. The direct jump to Google needs the website change `settings-save-or-discard`; before it, the window opens Settings > Notifications.
