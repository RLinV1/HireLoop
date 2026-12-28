# Submit Without Review

- **Asked:** submit applications with no one stepping in, off by default.
- **Done:** a third switch in Settings > Auto Apply. With Submit for Me on, queued jobs also go in with answers HireLoop AI wrote, and Workday forms are taken through each step.
- **Still waits for the person:** CAPTCHAs, emailed codes, password boxes, questions with no known answer, a draft with a `[blank]`, and required fields the page filled in by itself.
- **Why only Workday steps:** its step button is known by name. Other multi-step forms have no safe sign of which button moves on.
- **Migration:** `a7d2c9e4b610` adds one column, default false.
- **Left:** not run on a real job site. `extension/test/hands-off.test.js` runs the real page script and queue on a short Workday-style form.
