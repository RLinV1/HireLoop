## Why

After the Orbit landing page merged (PR #119), Raymond asked whether everything on the page moves, then asked to "add them and make each piece interactive when users scroll down", "just like a thing that runs a loop". Only the hero's Loop, the logo strip and the section headings moved; the section figures were still.

## What Changes

- **Scenes:** a small client wrapper (`(landing)/scene.tsx`) marks a figure `data-scene` "play" while it is on screen and the tab is visible, "rest" otherwise. Its pieces loop on plain CSS keyframes in `landing.css` (`.sc` classes), so a frame costs no script. A loop waits at its first frame until the reader scrolls to it and holds when it leaves.
- **The problem:** the usual way's tabs pile up and never clear; the loop's four steps light in turn while the return arrow runs.
- **Four stops:** each plate plays its screen. The resume is read into the bank, the match bars fill to the score, the form fills up to the question only you answer, and a tracker row moves from Saved to Applied. The cards lift under the pointer.
- **The extension:** the shortcut is pressed, the fields fill one by one as the side panel counts 11 to 14, the draft comes in and the panel asks for you. Submit stays yours.
- **Self-hosting:** the quick start types itself a line at a time and opens the app; each fact's mark glows in turn.
- **Get started:** two faint orbits behind the words, a dot going round each (`closing-orbit.tsx`, the home page only; `ClosingCta` takes an optional `backdrop`).
- With reduced motion, and before the page's script runs, every piece shows its finished frame. No change to fill or apply logic, the API, or any data.

## Impact

- `frontend/src/app/(landing)/scene.tsx`, `scene-at.ts`, `closing-orbit.tsx` (new); `loop-sections.tsx`, `closing-cta.tsx`, `page.tsx`, `landing.css`.
- `frontend/docs/motion.md`.
