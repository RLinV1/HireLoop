# 2026-12-13: The Orbit revamp (brand, icons, landing page)

## What changed

- Raymond asked for a full new look: new icons and UI in the app and the
  extension, and a landing page rebuilt with a unique animation that keeps the
  site's aesthetic. Mockups were shown first; he picked the Orbit logo and said
  to build it.
- The Orbit mark (`shared-ui/logo.tsx`, `public/hireloop-icon.svg`,
  `public/hireloop-logo.svg`, favicon and extension icons from
  `npm run favicon`): an open white ring on a brand tile, a mint dot in its gap.
- Colours (`shared-ui/tokens.css`): brand #4b3df5, ink #0e1320, new tints, new
  `mint` #7ef0c4, positive #14c08a. `frontend/docs/design.md` has the values.
- A line icon family, `shared-ui/glyphs.tsx`, now draws the rail's sections.
- The extension's in-page panel and toolbar badge take the new indigo (two
  colour constants). The popup keeps its old colours: the owner asked for
  them back after seeing the restyle.
- The landing page: The Loop (`(landing)/the-loop.tsx`) is the hero's figure,
  and `(landing)/loop-sections.tsx` holds the problem, four stops, extension
  and self-host sections. The hero reads "Your whole job search, in one loop."

## Decisions

- The Loop's centre counts "1 profile, set up once" and "0 fields typed
  twice", never applications sent: HireLoop sells quality, never volume.
- No label above a section heading (the KAN-923 rule). The plates' "FIG."
  marks are drafting notes, not labels.
- The rail layout stays (it is shared with the desktop window); only its
  glyphs and colours changed.
- The Loop runs only while on screen and the tab is visible, at about 40
  frames a second, with no libraries; with reduced motion it shows its
  finished frame. On a phone the four cards stack under "Now applying".
- The replaced sections (city hero, problems, why it exists, product
  sections) stay in the tree, unmounted, as the page's earlier scenes did.
- Self-host copy only claims what the README and `NO-PHONE-HOME.md` say.

## Left

- The app pages' layout from the mockups (a labelled sidebar, the Jobs list
  with score rings and a "Why it fits" panel) is not in this change; it
  touches page logic and the desktop window's shared shell.
- `next dev` reports "page files do not match any complete route" for pages
  outside `(seeker)` except `/` (so `/login` and `/design-kit` 404 in dev).
  Seen during this work and not looked into; the screenshots of app pages
  were taken signed in with a local stack.
