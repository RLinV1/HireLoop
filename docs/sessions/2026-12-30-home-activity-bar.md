# Activity across the foot of Home (2026-12-30)

Raymond asked for Activity at the bottom of Home, full width: the big grid on top, the four numbers under it, never side by side (a first try had them side by side and Raymond turned it down). The profile card should match Top Matches.

- **Layout:** Top Matches beside the profile, Activity under both (`frame.tsx`). The whole year shows, about 21px a day at 1280 wide.
- **Profile:** labelled rows share the card's height with the matches beside them.
- **One screen no longer holds:** at 1280 by 860, about 170px of Home is below the fold. A sixth to eighth match shows only where Activity still fits (`top-matches-frame.ts`).
- **3D:** the chart's room grows to 320px, and shrinks back once the skyline has folded. The numbers no longer fade out.
- **Checked:** Home's frame in headless Chrome at 390, 1280 and 1440 wide, with placeholders for the numbers and matches. Not on a running stack.
