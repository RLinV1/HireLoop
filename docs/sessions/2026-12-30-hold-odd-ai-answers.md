# 2026-12-30: Odd AI answers are held

Issue 588. `holdsOdd` runs in the page right before Submit, so it covers every AI (Claude, an own key, Local AI), edits and restored drafts, and older servers.

Decisions: false holds are fine, since the person only has to press Submit. The question's own words are left out of the copy check.

Left: when the posting is not on the form's page, copied words from it are not found; links, emails and phone numbers still are.
