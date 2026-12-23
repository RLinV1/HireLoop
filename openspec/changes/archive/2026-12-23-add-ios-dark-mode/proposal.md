## Why

Raymond asked for dark mode (2026-12-22), and the website now has a dark
theme. The iOS app was light only.

## What Changes

- The iOS app's colors follow the phone's light or dark setting, with the
  website's dark palette (`frontend/src/app/theme-dark.css`). Cards,
  panels, chips and the toast change with it.
- The HireLoop tab's website follows the phone too, through its own System
  pick.

Type and scope: `feat(ios)`.
