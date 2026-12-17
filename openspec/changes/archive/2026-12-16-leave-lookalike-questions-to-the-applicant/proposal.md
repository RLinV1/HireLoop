## Why

Tried on real job postings, the matcher answered questions that only looked like a saved answer. A work authorization question about the UK got the applicant's United States answer. A "without sponsorship" question got the opposite answer. A GPA, school or location box that asked something else was filled with the applicant's own. A wrong answer on an application is worse than an empty box, so these are now left to the applicant.

## What Changes

- Work authorization and sponsorship questions that name another country are not answered from the saved United States answers. On a job that looks to be outside the United States, those answers are left to the applicant unless the question names the United States.
- "Without sponsorship" wording keeps its meaning, and one box that asks two questions is left alone.
- Grade, degree, school, graduation and location look-alikes are left blank. Search boxes are never touched.
- A finished degree and a degree under way are two facts, and "currently a student" is its own fact.
- More common wordings are understood: start dates in month, day and year boxes, hourly rates, a full address in one box, pronouns, the United States under each of its names, degree initials, and graduation terms such as "Spring 2027".
- A required preferred name gets the first name, marked for review. An optional one stays blank.

## Impact

- `extension/src/content/matcher.js`, `options.js`, `profile.js`, `fill.js` and `main.js`.
- New tests in `extension/test/live-questions.test.js`; two lines of `extension/test/matcher.test.js` change to the new fact names.
- The wordings and pages came from real postings. No server change.
