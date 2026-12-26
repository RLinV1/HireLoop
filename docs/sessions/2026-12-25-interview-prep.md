# Interview prep

Issue #332. An application in Interviewing has an Interview Prep tab.

**Before deploying:** apply migration `a7d3e9c5f284`. It was checked offline
only.

Decisions:
- The model picks experiences by handle and never writes about the user, so
  nothing can be invented. The page shows the bank's own text.
- Questions are checked with `auto_apply/truth.py` and dropped when they name
  something neither the posting nor the bank holds.
- It counts against the drafted-answer limit rather than having its own.
- Any uploaded copy of an entry counts once (`copy_group`).

Left: tried with a scripted model only, not a real one. A long list on
Experiences may be folded, so a story's link can land at the top of the page.
