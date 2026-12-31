# 2026-12-30: Swipes finish after Back, and fewer reads

What changed (issues 595 and 597): Android sends swipes from an app-wide scope, and both phones read the statistics after a swipe only while their tab shows.

Decisions: one pull request, since both change the same two functions. No WorkManager job: the saved copy already covers a killed process, and a job would be a second sender to keep in order with the deck. The next open waits for the old sends first, because two decks writing the saved copy at once could lose a swipe.

Left: checked by CI only. Issue 596 (pull to refresh on Android's website tabs) stays open: a refresh wrapper round the web view can't tell a scroll inside the page's own lists from a pull, so it could reload the page and lose typed text. It needs trying on a phone or emulator.
