# 2026-12-30: Phones try a failed logo again

What changed (issue 593): a logo whose load failed is asked again after a minute.

Decisions: a refusal such as 404 or 422 is remembered; a 5xx, a 429 or no connection is a failure. A card already on screen keeps its letter until it is drawn again.

Left: nothing. Checked by CI only: this computer has no Android or iPhone tools.
