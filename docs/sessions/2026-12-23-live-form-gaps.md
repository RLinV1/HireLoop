# Form filling on real application pages

- Ran the extension on live Greenhouse, Workday, Ashby, Lever and other forms
  with a made-up applicant, stopping before Submit, and fixed what it missed.
- Lists: an option is taken only from the field's own list. A list that opens
  late can no longer answer the next question, such as work authorization.
- Questions: the text beside a box keeps the question itself, not an intro's
  question or its "* means required" note.
- Schools: searched by their short name. A different university or campus, or
  "Other" while the school is listed, is never picked; the person chooses.
- Resume: "Autofill from resume" boxes are told apart from the real upload.
- Job alert sign-ups are skipped without hiding real fields.
- `test/browser/live-forms.mjs` runs the extension on live pages. It, `live.mjs`
  and `batch.mjs` refuse anything that sends, and close WebSockets. Search GETs
  a form needs still go out, for the made-up applicant only.
- Known limit: a list that opens only after about 3 s, on controls that
  never set `aria-expanded`, could still be taken by the next field.
- `workday.test.js` takes about 11 minutes, as before: its tests use real waits.
