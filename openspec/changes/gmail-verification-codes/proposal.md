# Gmail verification codes

## Why

Many hiring systems email a code when an account is created. The extension stops there, so Auto Apply waits for the person to open Gmail and copy it.

## What Changes

- Settings > Notifications gets Fill Verification Codes From Gmail, off by default. It needs Google sign-in with permission to read Gmail, never an app password, and is separate from Suggest Stage Changes From Gmail.
- After HireLoop fills a Create Account form, it fills the emailed code when the page asks for one.
- An envelope in the extension's top bar checks the last 15 minutes of email once for each press.
- With the switch off, the extension waits for no code and asks for none. Where the server does not offer it, the envelope is hidden.
- A code whose email does not match the page is shown with its sender and Copy, never typed.
- In Auto Apply's own tabs, Verify is pressed once, with Submit for me and Create Accounts for Me both on.
- The privacy policies, the store listing and the Terms say when Gmail is read.

Out of scope: text message codes, authenticator apps, emailed links, automatic codes at sign-in or on Submit, and the live site.

## Impact

- One new column, `gmail_connections.read_codes` (migration `c38b462b2e0d`, default false).
- `GET /autofill/me` gets one field, `gmail_codes`: on, off or null.
- `POST /applicants/{id}/gmail/code`, the extension's worker, page scripts and panel, and the website's Settings.
- Calls to Google's Gmail API, which the server already used for suggested stage changes. `selfhost/NO-PHONE-HOME.md` has the line and the off switch.
- Pull request: `feat: fill emailed verification codes from Gmail`.
