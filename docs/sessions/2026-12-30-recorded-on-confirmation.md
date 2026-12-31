# Recorded note on the confirmation page (2026-12-30)

- Raymond submitted a Rippling form by hand. The Tracker had it as Applied, but the page said nothing and the tab in the HireLoop group stayed open.
- Tab: `sameForm` compares the ids in an address, and Rippling's confirmation adds `jobId`, which the form's address lacks (checked on the live form). `step=confirmation` is now in `PATHS` (`submitted.js`), which `closeApplied` accepts. This follows #555, which handled only a changed `step`.
- Note: `sayRecorded` in `background.js` draws it from the worker, so it also shows after a full-page submit. It is shown only once the server has the application.
- Decision: this is a new exception to "nothing else is drawn over the page". Raymond asked for it.

Left: submit a real Rippling application with the new build.
