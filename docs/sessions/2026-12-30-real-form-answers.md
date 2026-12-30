# Real forms again: wrong answers fixed (2026-12-30)

Raymond asked for more testing on hiring systems. `test/browser/live-forms.mjs`
opened 16 real postings on Greenhouse, Ashby, Lever, Workable and Oracle with a
made-up applicant and filled 14; the other two jobs were closed. Nothing was
submitted.

- Two wrong answers and several blanks fixed; the OpenSpec change
  `fix-real-form-answers` lists each with the company it came from.
- Every fix has a test with the real wording
  (`extension/test/real-form-answers.test.js`).

Left:

- Oracle stops at the email step, because the next step sends an email code.
- Rippling, SmartRecruiters, iCIMS and Taleo were not tried.
- On Windows, set `CHROME_PATH` to Playwright's Chromium for these scripts.
