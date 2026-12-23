## Why

Raymond asked for a dark mode. The website had a light palette only, and the desktop app shows the website, so the dark theme belongs in the website first.

## What Changes

- A dark value for every colour token, picked from the account menu as System, Light or Dark and kept in the browser. System follows the computer's setting.
- The theme is set before the first paint, so a dark page never flashes white.
- The landing page and the sign-in grid stay light, since their palette was drawn for white.

Pull request: `feat(frontend): dark mode for the website`.

## Impact

- `frontend/src/app/theme-dark.css`, `frontend/src/lib/theme.ts`, the account menu, the root layout, a handful of raw colours moved to tokens, docs.
