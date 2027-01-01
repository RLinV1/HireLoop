# PayPal's Eightfold form (2027-01-01)

- Raymond filled PayPal's application (paypal.eightfold.ai). Eightfold was in no list of hiring systems in the extension, so the panel said "Open a job to fill it". It is now in `job.js`, `scan.js` and `background.js`.
- The screener rules missed wordings that ask a little more than the saved fact (`WIDER_SCREENERS` in `matcher.js`). They take only a saved No, marked to check (`fillWider`).
- "Have you worked here before?" now applies on every site. The key keeps its name, `workday_never_worked_here`, so saved answers stay.
- Raymond asked for the nondisclosure box to be ticked. Only a required one is. The permission text names it. The phone apps' copy of that text is unchanged until ports are taken up again.
- Eightfold's date box drops a date that is typed and left. Typing "02 Jan 2027" turns its calendar to that day, and a click on the day (`[role='gridcell'][title='2027-01-02']`) keeps it (`fillPicker`). Enter works too, but the box is inside the form, where `never-submit.test.js` forbids an Enter key.
- Checked on PayPal's live form with sample data, nothing submitted: every question Raymond sent is answered except the two about software experience, which have no saved answer yet.
- Add to Tracker on that page is right: the iOS job (R0139265) is not in HireLoop's list. PayPal's other jobs are listed under Workday links, and their Eightfold pages are not matched to them yet.
