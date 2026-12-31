# The panel's Email Notifications line (2026-12-30)

- The card counts only the emails (submitted, needs input, errors). Fill Verification Codes From Gmail is a separate switch, so the card now says so when a Gmail is connected and every email is off.
- Settings reads its state every 5 seconds while it is open, waiting for each answer first.
- Turn On Emails (the server sends the emails) saves all three switches from the panel, with no website. Connect Gmail opens the website's Settings > Notifications in a small window: Google's sign-in still finishes against the website's session, never in the extension.
- `popup.js` now holds a repeating timer. A test that loads it must close its jsdom window, or the test file never ends.

Left: not tried in a real Chrome.
