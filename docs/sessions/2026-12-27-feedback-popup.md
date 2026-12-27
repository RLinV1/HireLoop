# 2026-12-27: Send Feedback is a popup

- Send Feedback in the account menu and on Help opens the form over the current page. The `/feedback` page is gone, at the user's request.
- `/feedback` forwards to `/help?feedback=1`, which opens the popup. Nothing in the phone or desktop apps or in an email links to it; the forward is for old links and bookmarks.
- A closed popup keeps the typed text, so a stray press outside loses nothing.
- Not run here: the website tour (`e2e/flows.spec.mjs` has two new tests). It needs the Compose stack. Start it by hand or wait for the weekly run.
