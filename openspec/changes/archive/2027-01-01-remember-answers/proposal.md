## Why

The website's Answer Bank card says the extension fills from saved answers, but the extension never read or wrote it. People answer the same questions on form after form.

## What Changes

- When an application is recorded as sent, the extension adds its reusable answers to the Answer Bank.
- A later fill uses a bank answer for a question with the same wording and no saved answer, marked to check.
- Users edit and remove these under Documents > Application Info, as before.
- No server change and no migration.

Pull request: `feat(extension): remember answers in the Answer Bank`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-autofill`: fills from and adds to the Answer Bank.

## Impact

`extension/` only. A server without the route behaves as before.
