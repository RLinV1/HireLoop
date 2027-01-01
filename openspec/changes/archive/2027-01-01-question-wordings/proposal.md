## Why
AAA's Workday form asks "Have you previously been employed with the Automobile Club of Southern California, ...". HireLoop knew "employed by", "for" and "at", not "with", so the saved No was not used. Terms boxes had the same weakness: a check of 1,574 real questions from 231 companies found privacy and terms questions left blank, and two arbitration agreements ticked because only the word "Accept" was read, not the question above it.

## What Changes
- Workday's own "previous worker" field gets the saved answer whatever the company writes there. The wording rule stays for every other field and knows many more wordings.
- Workday's own terms boxes are known by name.
- A box that only says I Accept or Yes is judged by the question above it, and a privacy or terms question asked as a list is answered.
- Arbitration, rules about using AI, drug tests and "my answers are correct" are left to the person.

## Impact
`extension/src/content/` (`fill.js`, `matcher.js`, `submit.js`, `options.js`). No new request, permission or setting.
