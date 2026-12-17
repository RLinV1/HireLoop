# 2026-12-16: fill embedded forms that load late

Branch `fix/late-embedded-form`.

## What changed

- A company careers page can load its hiring system's form in an iframe
  after the page has opened. The extension looked at the frames once, so a
  late form was never filled.
- `scan.js` now has `isFormAddress` (an http or https address on a hiring
  system's host) and `watchEmbedded(doc, onLoad)`, which calls back when such
  an iframe loads. `embeddedForms` uses `isFormAddress` too.
- `main.js` `followFrames` runs on the top page. It watches for 60 seconds
  (`FRAMES_MS`) and asks the worker to fill the frames when one loads, and
  at once if one is already there.
- The worker has a new `fillFrames` message, accepted only from a tab's own
  page. `injectLateFrames` lists the tab's frames and injects the content
  scripts only into frames on a hiring system's host that do not have them
  yet. Frames of other sites, such as ads, are skipped.
- A frame on a hiring system's host now waits for its page and its fields to
  settle before it scans, like the top page.

## Decisions

- Hiring-system hosts only, the same list the scan already used for
  embedded forms, so a stray frame never gets the applicant's data.
- 60 seconds is long enough for a slow careers page and short enough that
  the watcher is not left running.

## Left

- A frame Chrome does not let the extension enter stays as it was.
- The wordings and pages came from real postings. A form that loads after
  60 seconds is not filled until the applicant presses Fill again.

## Pick up

`npm test` and `npm run lint` in `extension/`. Tests: `panel.test.js` (the
watcher) and `queue.test.js` (the worker's `fillFrames`).
