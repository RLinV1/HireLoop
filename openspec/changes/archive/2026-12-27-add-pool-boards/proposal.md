## Why

Some roles have few recent jobs: psychologist, social worker, real estate agent
and clinician each had 14 or fewer on 2026-12-27, and security guard had none.
Their jobs were tagged correctly; the boards HireLoop reads just hold few of them.

## What Changes

- 131 company job boards join `scraper/boards.csv`, from the two pools of known
  boards. Each listed an early-career posting from the last two weeks and is
  named by its own hiring system (`docs/adr/0007-trust-the-hiring-systems-name.md`).

## Impact

`scraper/boards.csv` only. No code, no migration.
