# Default Sort on the Jobs page (2026-12-30)

- Raymond wanted Newest or Best Match as an always-on choice, set inside All Filters.
- `jobs/default-sort.ts` keeps it in a cookie and gives the address a visit without `?sort=` stands for.
- Decision: a cookie, as the page's view is, so there is no migration. It stays with the browser, not the account.
- The phone apps' Swipe deck keeps its own order.

Left: nothing known.
