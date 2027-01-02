# Applied here, employed here and LinkedIn links (2027-01-01)

Three reports from Raymond on a Workday form.

- `NAMED_ENTITY` in `fill.js`: "at a Ryan entity" is the company. "at a government entity" is not (no capital), nor a federal one (`ANY_EMPLOYER` still rules it out).
- `asksAppliedHere`: only when the question says "applied to/for a position" and names the form's company, "us" or "here". Raymond: "don't answer unless you are sure". So no company, an older server that sends no `applied_companies`, or an application on the tracker leaves it blank.
- An application the person made outside HireLoop is not on the tracker, so the answer is always marked to check.
- `linkedIn` in `profile.js` adds `www.`. Country sites (`uk.linkedin.com`) stay as saved.
