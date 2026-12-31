# 2026-12-30: The Gmail code watch survives a server error

What changed (issue 572): a 5xx answer or a lost connection no longer ends the watch for an emailed code.

Decisions: the service worker keeps the back-off with the sign-up, so a page reload can't skip it. The 2-minute limit stays, so a server that stays down is asked seven times at most.

Left: nothing.
