# Answer ADP's screening questions

## Why

On an ADP Workforce Now application the extension filled nothing. ADP draws its radio buttons and drop-downs itself, so the Yes/No questions were not even listed. The Autofill with HireLoop AI button was also drawn over ADP's fixed bar, on top of Finish Later and Next, and inside a date box. Several of the questions (weekends, weeknights, overtime, contacting the current employer) had no saved answer to use.

## What Changes

- The extension reads and fills radio buttons and drop-downs a page draws in its own components, and radio buttons with no name.
- My Profile > Application Answers > Availability asks about weekends, weeknights, overtime and contacting the current employer.
- "Date on which you can start if hired?" gets the saved earliest start, and "in a close personal relationship with anyone employed at" the saved Relatives at a Company answer.
- The AI button hides where the page's own fixed bar or a scrolled area covers its place, and a date box never gets one.

## Impact

`extension/src/content/`, the `AutofillAnswers` JSON (new optional keys, no migration) and `frontend/src/lib/autofill-answers.ts`.
