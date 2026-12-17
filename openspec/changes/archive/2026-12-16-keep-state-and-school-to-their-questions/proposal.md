## Why

A larger sample of real postings showed more questions that only use the words of a saved answer. "Please state the month of expiry" got the applicant's state. "What is your hometown? (District/State)" got it too. "School Major" got the school's name, and "School Minor" got it as well.

## What Changes

- The word "state" used as a verb ("please state", "you state", "to state"), and a hometown question, no longer get the applicant's state.
- A school's major gets the field of study, not the school's name. A school's minor is left blank.
- Plain "State" and "State of Residence" are answered as before.

## Impact

- `extension/src/content/matcher.js` and a new test in `extension/test/live-questions.test.js`.
- No server change.
