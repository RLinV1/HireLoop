# The home page's ring in 3D

## Why

Raymond asked for the home page in 3D, without lag. The first version was taken out because it crashed Safari's engine. He asked for it back, without Safari's iPhones and iPads if the crash could not be fixed.

## What Changes

- The hero's ring is a solid 3D tube that leans with the mouse. The current step wears a white sleeve that slides to the next step.
- The self-hosting section shows a small 3D server, and the closing section's orbits are 3D rings.
- The 3D code loads after the page and runs only on screen. Slow devices, browsers without WebGL and visitors who ask for reduced motion get the flat pictures.
- Safari's engine keeps the flat pictures too: every browser on an iPhone or iPad, and Safari on a Mac. The crash is rare and its cause was not found.
- The ring no longer restyles its whole content on every frame, and draws at most about 100 frames a second.

## Impact

- `frontend/src/app/(landing)/`, `frontend/docs/motion.md`
- New dependency: `three` (MIT), bundled with the app. No outbound call.
