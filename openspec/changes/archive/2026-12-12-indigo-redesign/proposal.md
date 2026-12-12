## Why

The app's colour was a violet that drifted between screens, and the seeker
navigation was a narrow white strip that blended into the page. The goal is
one indigo look across the web app, its icons and the landing page.

## What Changes

- Retone the shared tokens (`frontend/src/shared-ui/tokens.css`) from violet
  to indigo: brand, its hover and press steps, brand ink and tint, the rail
  tints, the page and border greys, the streak ramp and the Applied chip.
- Paint the seeker rail deep indigo (`nav*` tokens). On wide screens it widens
  into labelled rows with the wordmark; on narrow screens it keeps its icon
  tiles and the menu sheet.
- Draw Home's four numbers as one tinted summary band (a new `summary` stat
  tile) under a "Job search overview" heading, beside the range switch.
- Show a resume's target job under its name on narrow screens.
- Recolour the logo, favicon, extension icons and the landing page artwork.
- Update `frontend/docs/design.md` and the design kit to match.

Every visible element keeps its behaviour: the same links, routes, data and
controls. Only colour and layout change, so no spec delta (`skip_specs`).

## Impact

Frontend styles and a few components, the logo files and the extension
icons. The extension's code, the backend and the workflows are untouched.
