## Why
PayPal's form asks whether the applicant has professional experience with the role's tech stack, and whether they worked in an enterprise software environment. HireLoop had no saved answer for either, so they were left each time. A few wordings of the start date question were missed too.

## What Changes
- My Profile > Application Answers gets Software Work, two yes or no questions, shown when the user's roles are software ones.
- The extension answers the two questions from it. A Yes is marked to check.
- More wordings of "when can you start" use the saved Earliest Start.

## Impact
Two optional keys in the saved answers (JSON, so no migration), My Profile, `extension/src/content/`.
