# 2026-12-23: Submit for me and Tick terms boxes in the extension

Raymond asked that Auto Apply submit the jobs he swipes right on and tick the accept-terms boxes, both on by default. The server keeps both settings (previous change); this one makes the extension act on them.

## What changed

- `src/content/submit.js` (new): `termsBox` decides whether a consent box only accepts the site's terms, privacy policy or data processing (never a fact about the applicant, never a marketing, SMS or talent-community opt-in). `blocked`/`finalSubmit`/`canSubmit` decide whether a page's Submit can be pressed for the applicant: exactly one visible final Submit (Submit, Submit Application, Apply), no CAPTCHA widget or frame, no visible password box, not Workday. `pressSubmit` checks again and presses: the only click outside `safeClick`.
- `fill.js`: a consent checkbox that `termsBox` accepts is ticked when `ctx.tickTerms` is set, shown as Review ("Ticked for you … untick it if you don't agree"), and `countLeft` reports the ticked labels.
- `main.js`: reads `auto_apply` from the bundle (`tick_terms`, `submit_for_me`; an older server without it turns both off), reports `submit` in the queue counts, and answers the queue's `autoSubmit` ask by arming the submit watcher and pressing. A press with no confirmation in 20 seconds reports `queueSubmitStuck`.
- A page with a job-site account form (Create Account, Sign In) gets no ticks: agreeing there opens an account, which is the applicant's.
- `submitted.js`: the watcher exposes `arm` and `confirmed`, since a press by the extension is not a trusted event.
- `queue.js`: the fill PUT carries `ticked`; a tab that turns Ready presses once (`pressFor`) when exactly one frame has a form and says it can be submitted; `stuck` turns a pressed tab to Needs you.
- `review.js`: `autoSubmit` is answered only for the service worker.
- Docs that said the extension never submits: README, PRIVACY, store listing, CLAUDE.md, CONTRIBUTING, GLOSSARY, architecture, security audit.

## Checked

`npm test` (unit tests, 10 new in `test/submit-for-me.test.js`, on the saved Greenhouse fixture and plain forms), `never-submit.test.js` updated to allow only the checked press, lint. The Chromium queue test gained a Submit for me check on a new `submit-terms.html` fixture; it runs in CI only (no Chromium here).

## Open

- Real hiring sites in Chrome are untested here: confirmation wording, sites that submit through a script after a delay, and invisible reCAPTCHA v3 without a widget.

## Hardening (Dec 24)

- A button that says only "Apply" or "Apply now" counts as the final Submit only inside a form, so a posting page's Apply button, which opens the form, is never pressed by Submit for me. Tests in `test/submit-for-me.test.js`.
- The store listing's single purpose, its Applied line and its website-content answer now say a form's Submit may be pressed by Submit for me, so what is filed with the Chrome Web Store matches what the extension does.
- Security audit: a terms box that also agrees to be contacted, called or phoned (or autodialed) is an opt-in, so it is never ticked for the applicant. A phrase like "including my phone number" now also keeps a box unticked, which only means the applicant ticks it.
