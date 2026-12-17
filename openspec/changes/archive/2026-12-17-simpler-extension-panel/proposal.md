## Why

The side panel had two screens (a Fill card before a fill, the review after), a small End review button beside Fill again, long help text, and an Auto Apply card whose only job was to ask for Chrome's permission. Users asked for one screen and one big button.

## What Changes

- The review layout is the panel's only main screen. Before a fill it shows the job, the three counts at 0, the resume and ATS score, and one full-width button reading Fill; after a fill the same screen shows the lists and the button reads Fill again.
- The button sits right under the counts, at least 48px tall. While a fill runs, including a Workday step that fills itself, it is disabled, greyed and reads Filling…, announced to screen readers.
- End review is removed. A review still ends when the side panel closes, the tab leaves the page, or the account or server changes.
- Settings holds the Track, Autofill button and Auto Apply checkboxes. "Work on every job site" replaces the Auto Apply card: ticking asks Chrome for the job-site permission in the click, unticking gives it back and keeps the server's own.
- Descriptions are one short sentence. Consent and safety lines stay.

## Impact

`extension/src/popup/*`, `extension/src/content/panel.js`, `review.js` (fill state signal), `background.js` (one message type passes through). The old pre-fill resume picker and ATS card are gone. `extension/README.md`, `docs/extension-resume.md`.
