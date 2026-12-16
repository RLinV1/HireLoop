# Frontend tests on Windows

## What changed

`npm test` in `frontend/` found no tests on Windows and still passed. The
script now quotes its file pattern with double quotes, so it runs the same
tests on every system.

## Decisions

- Only the quotes change. CI runs on Linux, where the tests always ran.

## What is left

Nothing open.

## How to pick up

The rule is in `frontend/CLAUDE.md`, "Cross-platform scripts".
