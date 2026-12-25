## Why

Some job sites make the applicant create an account before they apply. The
extension filled the form and stopped. The user asked for the account to be
created too ("it should auto create the account too").

## What Changes

- A new account-wide setting, Create Accounts for Me, on by default.
- With it on, the extension presses Create Account on a form it filled from
  the saved account, once for each saved account, only when every guard holds.
- A settings save that omits a field keeps the stored value, so an older app
  does not turn a setting back on.

## Capabilities

### New Capabilities

### Modified Capabilities

- `extension-autofill`: Create Account may be pressed.
- `auto-apply-settings`: a second switch.

## Impact

Extension, backend (migration b3d7a1c95e42), website.
