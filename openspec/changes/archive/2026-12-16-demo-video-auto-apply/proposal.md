# Show one real application from start to end in the demo video

## Why

The demo video was recorded on version 0.11.0. The design, the extension's
side panel and the Tracker have changed since. It used practice pages, it
never showed Auto Apply, and its Tailor part showed an error message under a
caption that said the resume was ready.

## What Changes

- The video follows one story: upload a resume, tailor it to a real posting,
  press Auto Apply, the extension fills the real applications and drafts a
  written question, and the Tracker shows the jobs In Progress.
- The recorder takes real postings (`DEMO_POSTINGS`) and blocks every request
  that would send data to a job site. The practice pages are removed.
- The recorder fails a step when Tailor, the written answer or the queue did
  not finish, so an error can't end up in the video.
- The text beside the video, the README and the recording steps follow.

## Impact

- `extension/test/browser/demo.mjs`, `extension/test/fixtures/demo-*.html`
- `frontend/public/demo/`, `frontend/src/app/(landing)/demo-video.tsx`
- `README.md`, `frontend/docs/demo-video.md`, spec `demo-page`
