# 2026-12-23: WorkIt is no longer MIT

## What changed

- Root `CLAUDE.md`, Clean-room rule: the whole upstream WorkIt repo is now off
  limits, not only its extension, desktop app and `fill-engine`.
- `CONTRIBUTING.md` says the same for contributors. Raymond asked that nothing
  more is copied from WorkIt.

## Why

- WorkIt replaced its MIT license with a proprietary one on 2026-12-22
  (upstream commit `8f81502`). The new license bars copying the code and
  giving it to an AI tool.
- HireLoop imported its copy on 2026-12-10 (`64fcea0`). WorkIt's `LICENSE` was
  MIT at its last commit before that (`5740ca6`), and the only other license
  files were in the two folders HireLoop left out. An MIT grant already given
  covers that copy, so nothing in HireLoop had to change.
- `LICENSE` keeps WorkIt's copyright line and the MIT text, which MIT asks for.

## Left

- The import was not compared with WorkIt file by file.
- This is a reading of the licenses, not legal advice.

## How to pick up

Nothing is open. Keep the copyright line, and take nothing more from WorkIt.
