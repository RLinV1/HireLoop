# Show the animated film on the demo page

## Why

The demo page still plays the recorded tour. Raymond asked for the new
animated film there instead.

## What Changes

- `/demo` plays the animated film, muted and looping, with its poster. The
  text beside it says the people and companies are made up.
- The README shows the film too.
- The render makes a web copy of the film under 15 MB (1920x1080, 30 frames a
  second), which ships in the repo. The recorded tour's files are removed.

## Impact

- `frontend/public/demo/`, `frontend/src/app/(landing)/demo-video.tsx`
- `extension/test/browser/film/finish.mjs`
- `README.md`, `frontend/docs/demo-film.md`, spec `demo-page`
