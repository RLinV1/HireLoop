# Application Submitted pop-up (2026-12-30)

- Raymond submitted a Rippling form by hand. The Tracker had it as Applied, but the page said nothing and the tab in the HireLoop group stayed open.
- Tab: `sameForm` compares the ids in an address, and Rippling's confirmation adds `jobId`, which the form's address lacks (checked on the live form). `step=confirmation` is now in `PATHS` (`submitted.js`), which `closeApplied` accepts. This follows #555, which handled only a changed `step`.
- Pop-up: Raymond first asked for a note, then for a pop-up as Simplify has. `saySubmitted` in `background.js` draws it from the worker, so it also shows after a full-page submit. It opens only once the server has the application.
- It is a native `<dialog>` in a closed shadow root: the page's styles can't change it, and its words are never read as the page's confirmation.
- It has the panel's look: its header, colours (copied from `popup.css`, which a page can't load) and Appearance setting. Change both together.
- The tab closes 2 seconds after the submit (Raymond's call; it was 4), with the pop-up open or not. Any tab in the HireLoop group closes, not only those Auto Apply opened: a job's Apply link opens a new tab, which Chrome puts in the same group (`closeGrouped` in `queue.js`).
- Decision: this is a new exception to "nothing else is drawn over the page". Raymond asked for it.

Left: submit a real Rippling application with the new build.
