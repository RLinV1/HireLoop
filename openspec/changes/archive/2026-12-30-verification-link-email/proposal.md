## Why

The panel's envelope finds an emailed verification code. Some sites, such as Workday, email a link instead, so the envelope said there was no code and the person had to look for the email in Gmail.

## What Changes

- The envelope's check also answers a verification link when it found no code: only from the page's own site or hiring system, and only to an https address there.
- The panel shows the email's sender, the link's host and **Open Verification Link**. Only the person's press opens it.
- The automatic wait after Create Account does not change and never gets a link.
- Nothing about the link is stored or logged, and the server never opens it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gmail-updates`: a verification link is answered only for the envelope.
- `extension-autofill`: the envelope shows the link and a button.

## Impact

`backend/app/services/gmail_codes.py`, the `link` field of `POST /applicants/{id}/gmail/code`, the extension's service worker and panel. No migration, permission or dependency. An older extension ignores the new field, and an older server never sends it.
