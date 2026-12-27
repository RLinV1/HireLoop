# UI audit follow-ups (2026-12-26)

Raymond asked for the five open items of the UI audit, in order.

- **Swipe:** on a phone the title sits beside the logo, so every fact shows at
  375 by 667. A flick swipes: 32px at half a pixel per millisecond over the last
  100 ms (`swipe/card.ts`).
- **Phone apps:** the same flick rule (`SwipeGesture`), experience and visa on the
  card, and the heading "Why It Fits". Compiled and tested by CI only.
- **Extension:** all colors are tokens at the top of `popup.css` and `panel.js`,
  with a dark set from the website's dark theme. It follows the computer: there
  is no switch of its own. `test/theme.test.js` checks the contrast. The button
  drawn next to a question on a job page stays light, as job pages are.
- **Home's activity chart:** `role="application"`, since `img` hid its keys.
- **Tab rows:** `useEdgeFade` (`components/ui/use-edge-fade.ts`) is shared with
  the Experiences section row.

Checked in a preview with sample data at phone and desktop sizes, light and dark.
Not tried in Chrome's real side panel, with a screen reader or on a real phone.
