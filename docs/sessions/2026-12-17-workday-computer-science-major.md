# 2026-12-17: Computer Science on Workday

Branch `fix/workday-computer-science-major`.

## What changed

- On Workday, a saved major of Computer Science ("Computer Science (BS)",
  "B.S. Computer Science" and "CS" too) is searched as "Computer and
  Information Science", then "Computer and Information Sciences", then
  "Computer Science", each only as an exact option name, then a close match.
  `workdayMajors` beside `MAJOR_NAMES` in `options.js` holds the rule;
  `fillPrompt` and `pickInPrompt` in `workday.js` use it. When one search
  shows several of the names, that order decides.
- Not covered on purpose: "Computer Science and Engineering", "Computer
  Engineering", "Data Science", double majors.
- Other forms keep `otherNames`: the exact "Computer Science" option wins.

## Tests

New tests in `workday.test.js` and `options.test.js`. No existing test
changed: the old Workday test's list had no exact "Computer Science", and
`options.test.js` covers `choose`, which is unchanged. The browser tests'
Workday list has only "Computer Science", so they still get it.

## How to pick up

The main agent runs `test:browser`, `test:queue` and `test:e2e`.
