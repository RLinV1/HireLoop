# 2026-12-31: the 3D ring is back, except in Safari's engine

## What changed

- The ring, server and closing rings from `wip/landing-3d-webgl` are back in `(landing)/`, on three.js.
- The ring's tilt is a `transform` on the tilted element. It was a custom property on the stage, which restyled the whole ring every frame.
- Frames under 10ms apart are skipped, so 120Hz and 144Hz screens draw about 60 to 72 a second.

## Decisions

- Safari's engine keeps the flat ring. Raymond asked to fix the crash or leave iPhone and iPad out. WebKit 18.5 on Windows crashed in 1 of about 50 loads, while scrolling. Fast scrolling, resizing and switching 3D on and off did not trigger it, and 20 loads with and 20 without 3D had no crash. With no cause found, no fix could be proved. The check also covers Safari on a Mac, the same engine.

## Checked

- The real home page, bundled as a static page, in Chrome 138, Firefox 139 and WebKit 18.5 at phone and larger sizes.
- Chrome, 1280px, AMD built-in graphics, 165Hz, main-thread work for each frame: 20.6ms before, 5.6ms after, 4.6ms with the flat ring.

## Left

- A real iPhone and iPad, and a newer WebKit, before 3D is turned on there (`SAFARI_ENGINE` in `use-scene-3d.ts`).
