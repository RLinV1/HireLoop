## Why

Raymond found the Password Manager lackluster: Add Account opened an inline
form inside the card, there was no way to search saved sign-ins, and the rows
ran together with only a thin divider between them.

## What Changes

- Add Password and Edit open one modal dialog. Edit can change the name, the
  email and the password (blank keeps the saved one); the site stays.
- A search box filters saved sign-ins by name, site address or email.
- Each sign-in is its own card: the site's icon (or initials), its name and
  address, the email with Copy, the password hidden with Show and Copy, then
  when it was last filled and last shown.
- A header card with the count and the Add Password button, a proper empty
  state, and a "Password Manager" title in the top bar.
- Passwords stay sealed on the user's server and are read only on Show or
  Copy; the list never holds them, and nothing logs them.

## Capabilities

### New Capabilities

- `password-manager`: the web app's Password Manager page.

## Impact

- `frontend/src/app/(seeker)/passwords/` (new `password-manager.tsx`,
  `filter.ts`), `frontend/src/lib/site-accounts-actions.ts` (`editSiteAccount`
  replaces `saveSitePassword`), the old `auto-apply/info/site-accounts.tsx`
  removed. No API or schema change: `PATCH /site-accounts/{id}` already took
  the label, login and password.
