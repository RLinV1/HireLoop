# 2026-12-27: Brighter dark mode

Raymond sent a screenshot of Home in dark mode ("i can't see it that well") and asked for text that pops on the whole site.

- **Cause:** words passed 4.5:1, but nothing measured surfaces. A card was 1.08:1 on the page and a row 1.08:1 on its card.
- **Change:** `theme-dark.css` has a darker page, lighter cards, rows and edges, and brighter words. Home's tiles get a thin edge. The streak colours now go from dark to light. `text-advanced` has its own dark value, since `--color-advanced` also sits under white words.
- **Tests:** `lib/theme-contrast.test.ts` holds floors for dark words, surfaces and edges.
- **Copies:** `landing.css`, the Android, iPhone and desktop apps and the extension took the same values.

**Logo:** its tile now takes the brand fill, not the word colour, so the white h stays clear.

**Decided:** the light theme and fills under white words stay as they were.

**Pick up:** to retune, change `theme-dark.css`, run the contrast test, then search the repo for the old hex values and change the copies.
