## Why

Raymond asked for a new demo video with bold animation that shows how HireLoop works. The recorded tour on `/demo` is a plain screen recording at 1920x1200.

## What Changes

- A film project in `extension/test/browser/film/`: a stand-in API with made-up data, a capture script that photographs the real web app and extension, an animated page, a music synthesizer, and scripts that render and check a 1920x1080 file at 60 frames a second.
- `npm run film:capture`, `film:render` and `film:finish` in `extension/`.
- `frontend/docs/demo-film.md`: how to render it again, what is real, what is made up, and the licenses.

## Impact

Test tooling and docs only. The film folder is outside the packaged extension. The `/demo` page and its video do not change, and the film file is not committed.
