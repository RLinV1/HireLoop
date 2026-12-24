# 2026-12-23: phone width and import date

Two display bugs found by testing the reloaded app with Playwright. A grid with no column template sizes its one column to the widest card, so a `truncate` inside never cuts: give such a list `grid-cols-1`. `formatDate` is UTC; a moment a person made something uses `LocalDate`.
- A company page's filters were stacked in a column: `JobFilters` draws no row of its own, so its parent must.
