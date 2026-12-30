# Real forms again: wrong answers fixed (2026-12-30)

Raymond asked for more testing on hiring systems. `test/browser/live-forms.mjs`
opened 16 real postings on Greenhouse, Ashby, Lever, Workable and Oracle with a
made-up applicant and filled 14; the other two jobs were closed. Nothing was
submitted.

- Two wrong answers and several blanks fixed; the OpenSpec change
  `fix-real-form-answers` lists each with the company it came from.
- Every fix has a test with the real wording
  (`extension/test/real-form-answers.test.js`).

A second sweep filled 24 more postings (Greenhouse, Ashby, Lever, JazzHR,
Jobvite, Workable). It found a ticked promise to limit AI use, the LGBTQ
question read as the transgender one, drafts for a referrer's name and email,
and "BA" picked for a B.S. All fixed and refilled.

Left:

- Oracle stops at the email step, because the next step sends an email code.
- Rippling and SmartRecruiters show the test browser a bot check, iCIMS still
  does not answer, and the feed has no Taleo posting: try them by hand.
- `code-watch.test.js` "a refused submit on a page with a code" failed once with
  the whole suite running and passes alone.
- On Windows, set `CHROME_PATH` to Playwright's Chromium for these scripts.
