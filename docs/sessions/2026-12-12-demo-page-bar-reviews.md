# 2026-12-12: job sites bar and placeholder reviews on /demo

Raymond: "the what the job sites work on should be a scrolling bar", "add
some reviews on that page showing customers happy with the app", "I'm telling
you to do that as a placeholder".

- The job sites are cards in a `.drift-row` (landing.css), paused on hover
  (`.sites-bar`), hand-scrollable with reduced motion.
- Three placeholder reviews (`REVIEWS` in `demo/page.tsx`), each tagged
  "Example review" and signed "Sample user, ...": no invented names or
  companies, so nobody reads them as real. Replace them with real quotes
  (with the person's OK) and drop `example`, or set `REVIEWS_SHOWN = false`.
