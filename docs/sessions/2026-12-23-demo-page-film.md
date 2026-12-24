# 2026-12-23: the demo page plays the animated film

## What changed

`/demo` and the README show the animated film (`frontend/docs/demo-film.md`) in place of the recorded tour. `film:finish` now also makes the web copy.

## Decisions

- Raymond asked for the film on `/demo`. This closes that open item in `2026-12-23-demo-film.md`.
- The web copy keeps 1920x1080 but runs at 30 frames a second. That keeps it under the 15 MB limit for a file in the repo.
- The recorded tour's MP4 and poster are removed, since no page uses them. Its recorder (`npm run demo`) stays.
- The film shows a made-up form, so the page no longer says "the real form". It says the people and companies are made up.

## Left

- The full 60 frames a second film is only on Raymond's computer.

## How to pick up

Follow `frontend/docs/demo-film.md`, steps 3 and 4.
