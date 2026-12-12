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
- `extension/test/browser/live.mjs` gains `ALLOW_UPLOAD=1`, which lets the job
  site store the test applicant's resume file. Anything that names submit or
  apply stays blocked.

## Impact

- `extension/src/content/matcher.js`, `extension/test/matcher.test.js`,
  `extension/test/browser/live.mjs`, `extension/README.md`.
