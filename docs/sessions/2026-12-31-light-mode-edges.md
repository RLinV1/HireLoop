# Light mode edges, theme button and a fuller profile card

Raymond asked for three things on Home: the light and dark switch right of the bell, section edges he can see in light mode, and more in the profile card.

## What changed

- `tokens.css`: a rule is #d6d6d6 (was #e8e8e8), a card's edge #c4c4c4 (was #d9d9d9), and `--shadow-tile` now draws the edge in light mode, as it did in dark. This reverses "no outline on Home's tiles" (KAN-173). `theme-contrast.test.ts` holds the floors.
- The seeker top bar has `ThemeButton` after the bell. It is hidden below `sm`, where the title needs the room; the account menu keeps Appearance.
- Home's profile card reads the experience bank too and shows links, education, experience, skills, the starred resume and work authorization in ruled rows (`home/profile-facts.ts`).

## Not checked

The website tour was not run, and nothing was tried on a running stack.

## Apps

Android, iPhone and the desktop app's own pages kept a copy of the old faint light edge (#e7e9ee). Each is now #c4c4c4, the website's card edge. The phone apps were not built here; CI does that.
