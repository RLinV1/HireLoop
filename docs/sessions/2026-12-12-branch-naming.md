# 2026-12-12: descriptive branch names

## What changed

- Root `CLAUDE.md` (Conventions): branches are named `<type>/<topic>`
  (`feat/auto-track-submit`), one per pull request, deleted once merged.
  Tool-made names (`claude/project-thread-…`) are swapped for a descriptive
  branch before the pull request opens.

## Decisions

- Raymond asked for branch names that fit the work.
- The old `claude/project-thread-…` branches were not renamed: every one of
  them (and `chore/remove-hosting-leftovers`, `feat/greenhouse-live-dropdowns`,
  `feat/how-heard-answer`, `fix/workday-hidden-required-star`,
  `fix/merge-migration-heads`) was already merged into main, so a rename would
  only relabel history. Deleting them was put to Raymond instead.
- `fix/merge-migration-heads` never had a pull request; the same fix reached
  main through PR #44.

## Left

- Delete the merged branches once Raymond confirms, and decide on GitHub's
  "Automatically delete head branches" setting.

## Pick up

`git ls-remote --heads origin` should list only `main`, the Release Please
branch and branches with open pull requests.
