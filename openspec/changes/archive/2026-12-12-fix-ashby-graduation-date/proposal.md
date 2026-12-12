## Why

On a live Quora posting on Ashby, the field "Graduation Date or Anticipated
Graduation Date. For most recent or in progress degree." got "B.S.": the word
"degree" in its help text matched the degree rule before the graduation rule,
and the date picker was left open. The test script live.mjs also blocked
Ashby's resume upload, so the page showed "failed to upload", which kept the
clip out of the demo video.

## What Changes

- The degree rule no longer matches a field that names a graduation or
  completion date; such a field gets the graduation date.
- After filling a graduation or start date, the extension takes the focus
  off the field and presses (never clicks) the page's empty body, so a
  calendar the page opened closes. (Escape closed it but also cleared Ashby's
  value; a blur alone left it open.)
- A file field labelled as the hiring system's own autofill, or sitting in a
  small box that says so while the page has another file field ("Autofill
  from resume" on Ashby), is left alone: uploading there makes Ashby overwrite the
  form with its own guesses, and it showed an error.
- `extension/test/browser/live.mjs` gains `ALLOW_UPLOAD=1`, which lets the job
  site store the test applicant's resume file. Anything that names submit or
  apply stays blocked.
- The home page's demo video now shows the extension on that real Quora
  posting (made-up test applicant, nothing submitted, labelled on screen)
  instead of the practice application. README and
  `frontend/docs/demo-video.md` updated.

## Impact

- `extension/src/content/matcher.js`, `extension/src/content/fill.js`, `extension/test/matcher.test.js`,
  `extension/test/browser/live.mjs`, `extension/README.md`, `frontend/public/demo/hireloop-demo.mp4`,
  `frontend/docs/demo-video.md`, `README.md`.
