## Why

On Workday, an applicant whose saved major is Computer Science should get "Computer and Information Science" in Field of Study. Today the exact saved name is searched first, so a list that has both names gets "Computer Science".

## What Changes

- On Workday, a Computer Science major (also "Computer Science (BS)", "B.S. Computer Science", "CS") is searched as "Computer and Information Science", then "Computer and Information Sciences", then "Computer Science", each as an exact option name, then a close match. When one search shows several of these, that order decides.
- "Computer Science and Engineering", "Computer Engineering", "Data Science" and double majors are not treated this way.
- Forms outside Workday keep their order: an exact "Computer Science" option still wins there.

## Impact

- `extension/src/content/options.js` and `workday.js`.
- Tests in `extension/test/options.test.js` and `workday.test.js`; `extension/README.md`.
- No server change.
