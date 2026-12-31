# 2026-12-30: The desktop app opens on the last page

What changed (issue 601): the app keeps the last page's path in `settings.json` and opens it at the next start.

Decisions: a fixed list of the applicant's own pages, not a list of pages to avoid, so a new session page is never kept by mistake. Only the path is kept, since what follows `?` can hold a search or a code. No sign-in check before opening: the website itself sends a signed-out visitor to its sign-in page, and arriving there clears the page.

Left: a page deleted since that the website answers with 200 and its own "not found" text shows that text, with its link to Home.
