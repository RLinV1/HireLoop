# Create Accounts for Me

## What changed
- New account-wide setting, on by default, next to Submit for Me.
- The extension presses Create Account through `pressCreateAccount`
  (`extension/src/content/submit.js`).
- Migration `b3d7a1c95e42` adds the column. It was checked with `--sql` only
  and has not been applied.

## Decisions and why
- The user asked for it on 2026-12-25 ("it should auto create the account
  too"). It reverses the rule that a person always presses Create Account.
- One press for each saved account (site host and login), kept in local
  storage until sign out, so an error page or a second job on the same site
  does not press again.
- No press while a box of the form has focus or was typed in during the last
  five seconds. The setting is read from the server before each press.
- On Workday the press goes to the `click_filter` over the button, as a mouse
  click does.
- A settings save that omits a field keeps it, so Android and iOS, which do
  not know this setting, cannot turn it back on.

## Left to do
- Apply the migration: start the stack (`migrate` service).
- Android and iOS have no switch for it.
- Not tried on a real job site, on purpose.

## Pick up
`extension/test/create-account.test.js` has one test per guard.
