# Landing page redesign (2026-12-26)

**Asked:** Raymond wanted the landing page to look distinctive, with much less
text and visuals that show how HireLoop works.

**Changed:** a new hero loop with an icon for each step, five process panels,
four product sections on coloured stages, eight reviews, and Demo in the
header. The company logo strip, the demo page's placeholder reviews and the
demo film's whooshes are gone.

**Decided:** Raymond looked at four heroes (the loop, real app screens, a stack
of job cards and the first loop) and kept the loop, with an icon per step
instead of a logo travelling round it. Raymond confirmed the eight reviews are
from real people who agreed to be quoted. A new logo was tried and dropped, so
the Orbit mark stays.

**Dark mode:** #426 landed first. The new sections take the theme's colours. The
loop's band stays pastel with dark step names in both themes; only its middle
follows the page.

**Measured** (production build, 4x slower CPU, 10 Mbps, median of 7 loads, two
runs each, before dark mode was merged in): headline 1.24 and 1.78 s before,
1.49 and 1.47 s after; 27 to 33 frames per second in the hero before, 98 to 104
after; 293 KB of script before, 290 KB after; 613 KB in total before, 654 KB after.

**Left:** `extension/test/browser/film/capture.mjs` stops at its ATS score step
(the select is hidden), so a full re-capture of the film needs that fixed.
The auto-apply feature page still says "You send every application yourself.",
which is not true with Submit for Me on.
