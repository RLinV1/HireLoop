# Hide a company

Issue #364. The table `hidden_companies` holds one row per applicant and
company. The hiding is done on the server, in `JobFilters.hidden_companies`, so
every list and match gets it.

**Before deploying:** apply migration `d2f6a8c91e34`. It was checked offline
only.

Decisions:
- The company's own page still lists its jobs, and says it is hidden.
- Hiding does not unfollow. A followed company that is hidden sends no news.
- Jobs already queued for Auto Apply stay queued.

Known gap: Show Again pressed in another tab does not bring jobs back to a tab
that hid them itself, until that tab is closed.
