## Why

Fill matched a question by the fact's word alone. "Country of birth" got the home country, "Employer phone" the person's own phone, "Years at current company" the company's name and "Mother's first name" the person's first name, each shown as done. About 170 of 360 look-alike questions got a wrong fact.

## What Changes

- After a question is matched to a fact, its label is checked against the look-alikes of that fact: birth, licences and passports, an employer's or school's contact details, past addresses, other people, lengths of time and places the person wants to work.
- A plain "City" or "Phone" under a past job's, school's, licence's or emergency contact's heading is left too.
- A question left this way is the person's to answer, or is drafted when it is a written question.

## Impact

Extension only (`matcher.js`). More boxes are left empty, so more forms can stop at Needs you. No API change and no migration.
