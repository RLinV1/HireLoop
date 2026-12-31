# ADP's screening questions (2026-12-31)

- Raymond saw 0 filled on an ADP Workforce Now application, and the AI button drawn over ADP's Finish Later and Next.
- Cause: ADP draws radio buttons as `role="radio"` elements and drop-downs inside a shadow root, which `scan.js` did not read. Its older radio inputs have no `name`, so each became a question of its own.
- Fix: `drawnRadios`, `shadowSelect` and `namelessSet` in `scan.js`. The button's `covered` check in `question-button.js` samples its four corners.
- New saved answers under Availability, not Screener Facts: `weekends_ok`, `weeknights_ok`, `overtime_ok`, `contact_current_employer`. None of These Apply would have set them all to No.
- "Close personal relationship with anyone employed at" uses the saved Relatives at a Company answer.
- Checked against ADP's own components on a public ADP career page: the drop-down, date box and a radio group take a script's press. Nothing was submitted.

Left: fill a real ADP question page with the new build. That page loads only inside an application, so its exact markup was not seen.
