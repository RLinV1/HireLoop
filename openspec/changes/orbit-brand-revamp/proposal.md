## Why

Raymond asked for a full new look for HireLoop: new icons and UI across the web app and the Chrome extension, and a rebuilt landing page with a unique animation that keeps the site's aesthetic (the drafting grid, paper white, the colour blends). He approved the mockups and picked the Orbit logo on 2026-12-13.

## What Changes

- **Brand:** the Orbit mark (an open ring on an indigo tile with a mint dot in its gap) replaces the loop arrow around a check, in `shared-ui/logo.tsx`, `public/hireloop-icon.svg`, `public/hireloop-logo.svg`, the favicon and the extension icons (`npm run favicon`).
- **Colours:** `tokens.css` moves the brand to #4b3df5 (hover #3a2de0, active #2f23bf), deepens `ink` to #0e1320, retunes the brand tints and rail tints, adds `mint` #7ef0c4, and moves `positive` to #14c08a. Contrast is kept: white on brand 6.39:1, `brand-ink` on `brand-tint` 6.9:1.
- **Icons:** a HireLoop line icon family, `shared-ui/glyphs.tsx`, draws the rail's sections (Home, Jobs, Auto Apply, Tracker, Experiences, Documents, Passwords, Profile) and the landing page's marks.
- **Extension:** the popup and the in-page panel take the new colours and cards; markup and behaviour are unchanged.
- **Landing page:** the hero's figure is now The Loop (`(landing)/the-loop.tsx`): one application travels a track past the four products and the next job starts a new lap. It runs only while on screen and the tab is visible, and with reduced motion it is the finished frame. New sections in `(landing)/loop-sections.tsx`: the problem against the loop, four stops on the loop (each linking to its feature page), the Chrome extension, and self-hosting. The hero headline reads "Your whole job search, in one loop." The replaced sections' files stay, unmounted.
- No change to fill or apply logic, the API, or any data.

## Impact

- `frontend/src/shared-ui/tokens.css`, `logo.tsx`, `glyphs.tsx` (new), `shell.tsx`.
- `frontend/public/hireloop-icon.svg`, `hireloop-logo.svg`, `src/app/favicon.ico`, `scripts/make-favicon.mjs`.
- `frontend/src/app/(landing)/page.tsx`, `data.ts`, `landing.css`, `the-loop.tsx` (new), `loop-sections.tsx` (new).
- `extension/icons/*.png`, `extension/src/popup/popup.css`, `extension/src/content/panel.js` (colours only), `extension/src/background.js` (badge colour).
- `frontend/docs/design.md`.
