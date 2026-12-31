# 2026-12-30: Every Auto Apply switch on the phones

What changed (issues 590 and 591): the phones' Auto Apply tab shows the website's three switches, and a tap sends only the one that changed.

Decisions: one pull request for both issues, since both rewrite the same save. The apps no longer read `tick_terms` and `swipe_deck`, which they never showed.

Left: the words are typed in each app (`AutoApplySwitch`), so a change to the website's `ROWS` must be copied. A self-hosted server from before 2026-12-25 puts the settings it isn't sent back to their defaults; updating it fixes that.
