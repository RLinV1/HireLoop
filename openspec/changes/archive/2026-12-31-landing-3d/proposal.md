# Landing page in 3D

## Why

Raymond asked for the home page to stand out more, with three.js, without lag and on every device. He also found the hiring systems section too empty, the review cards too faint and the step icons badly seated on the ring.

## What Changes

- The hero's ring is a solid 3D tube that leans with the mouse. The current step wears a white sleeve that wraps the tube and slides to the next step.
- The self-hosting section shows a small 3D server, and is shorter.
- The closing section's orbits are 3D rings.
- The extension section's browser window leans in 3D (CSS only).
- The 3D code loads after the page, runs only on screen, and gives way to the flat pictures on a slow device, without WebGL or with reduced motion.
- The hiring systems row is larger with less space around it. Review cards have a gray background and a border.

## Impact

- `frontend/src/app/(landing)/`, `frontend/docs/motion.md`
- New dependency: `three` (MIT), bundled with the app. No outbound call.
