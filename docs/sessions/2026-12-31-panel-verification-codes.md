# The panel turns on verification codes

Raymond: "the setting in the extension should be for fill verification codes", and Turn On must lead to Google.

- The panel's Email Notifications card is gone. **Fill Verification Codes From Gmail** is a box under Create Accounts and Sign In for Me.
- Ticking it sends `PATCH /applicants/{id}/gmail {read_codes: true}`. The server answers 404 or 409 when Google must ask first. The panel then opens `/settings/notifications?turn_on=codes` in a small window, and that page goes to Google.
- The box is ticked only when `gmail_codes` says `on`, read every 5 seconds while Settings is open.
- The direct jump to Google is in the website change `settings-save-or-discard`. Merge that one first.
- Not tried with a real Google account.
