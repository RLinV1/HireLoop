# 2026-12-27: Onboarding shows roles from every field

- The role question shows ten tiles from tech to nursing and teaching. Show More Roles adds fourteen, such as law, science, HR and media. This is part 3 of RLinV1/HireLoop#429.
- The sets are chosen by hand (`popular-roles.ts`), because the roles with the most postings alone read wrong: some are posted in bulk and few students want them. The order inside each set is the API's popularity order.
- Ten, not twelve: worked out from the page's sizes, twelve would pass 800px of height, and this page must not scroll.
- Data Scientist, Product Manager and Electrical Engineer moved from the first set to the second to make room.
- Every role in `job_roles` now has employers in `preview-jobs.ts`. Only a typed role still uses the general ones.
- Not run here: the website tour, which now checks the tiles and that the page fits 1366 x 680. It needs the Compose stack.
