# SmartRecruiters' question step (2027-01-01)

Raymond sent a City of New York application: four "Unlabelled field" rows, agreement boxes not ticked, and Ready to Submit after step one.

- **How the structure was found:** the site's first step was opened and its own question parts (`sr-question-field-*`) were drawn on that page with made-up questions. Nothing was typed or sent. Labels hold a `<slot name="label-content">`; `labelText` in `scan.js` now reads what a slot shows.
- `openOptions` finds a list by its id in the shadow roots above the box. `radioSet` follows a circle into the slot that holds it.
- **Ready:** `moreSteps` in `submit.js`. Reason `press_next`, in `queue.js` and the web app's `tab-reason.ts`. Workday's first step also says Press Next now, unless Auto Apply goes on by itself.
- `stepName` in `smartrecruiters.js` starts the next fill when the question step appears.
- **Left to the person:** "I certify that all entries are true ..." (the rule since 2026-12-27).
- **Not checked:** the whole flow on a real second step. Reaching it means pressing Next on a real application.
