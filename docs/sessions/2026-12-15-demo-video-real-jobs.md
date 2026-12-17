# 2026-12-15: The demo video follows one real application

## What changed

- `extension/test/browser/demo.mjs` records one story: upload a resume, tailor
  it, press Auto Apply, the extension fills the real forms and drafts a
  written question, the Tracker shows the jobs In Progress.
- It takes real postings from `DEMO_POSTINGS` and blocks every request that
  would send data to a job site. The practice pages are gone.
- It turns Local AI on itself. The old video showed Tailor's error message
  because Local AI is off on a new stack.

## Decisions

- The user asked for this story, the new design, and real jobs. The postings
  used: Netic "Software Engineer, Product (New Grad)", Charta Health "Software
  Engineer" and Base Power "Software Engineer, Backend", all on Ashby, picked
  from the Jobs page.
- The applicant is Kevin Tran, a made-up person from the reading set. The
  first one had too little on the resume to tailor.
- The user asked for a visible cursor, and for no outline or jump on the job
  list. The Jobs scene starts further down the list, at the posting it opens.
- The video ends at In Progress. Nothing was submitted, so Applied would not
  be true.

## Left

- The Jobs scene of this video was trimmed by hand after the recording.
  `demo.mjs` now starts that scene in the right place itself, and scrolls
  smoothly, but has not recorded a full run since that last edit.
- A job opened from a scrolled Jobs page showed the job page already scrolled
  down. The recorder scrolls back up off camera. Check whether the app does
  this for people too.
- Tailor sometimes repeated the coursework line under Education. Not looked
  into.

- Record again when a posting in it closes and that matters, or when the
  design changes (`frontend/docs/demo-video.md`).
