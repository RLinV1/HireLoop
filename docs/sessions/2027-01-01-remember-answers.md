# Remember answers in the Answer Bank (2027-01-01)

## Changed

The extension now reads the Answer Bank for a fill and adds to it when an application is recorded as sent. OpenSpec change `remember-answers`; tests in `extension/test/answer-bank.test.js`. No server change.

## Decisions

- Saved profile answers always win, and matching is the server's own `wording`, ported. No fuzzy match: a wrong reused answer is worse than an empty box.
- Essays are settled out: long-answer boxes are never saved, as the bank is for one-off questions. A written answer typed in a short box is saved, flagged for review.
- A screener answered by hand is saved only for general questions (let go, outside work, government work, non-compete, conviction, business software) and only while the profile holds none, so there is one place to edit. Relatives, referrals, tech stack and pending offers are about one company, one job or soon out of date.
- Dates and months are not saved: they go stale. A bank entry added on the website can still fill one.
- The one-company filter also applies when filling, as does `applied_here`.
- A box the site had filled before HireLoop's fill is saved only if its value changed.
- The mark for a reusable answer is removed before `/sent`, since older servers refuse unknown fields.
- A saved draft for this job beats the bank: the bank leaves that text box to the draft.
- The save runs in the background: awaited, it held the Application Submitted pop-up on "Saving".
- A written pick on buttons or a searchable list now holds the form like written text (`holdsWritten`).

## Left

- A question a bank answer reveals is not filled until Fill is pressed again.
- A value a site writes after HireLoop first looks at a box (a site's own resume parsing, say) still looks typed and is saved.

## How to pick up

`cd extension && node --test test/answer-bank.test.js`.
