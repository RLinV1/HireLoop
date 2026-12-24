# 2026-12-23: internships had no job type

Found by testing the reloaded app with Playwright: NVIDIA's company page, filtered to Internship, was empty.

- **Cause:** `descriptions.py` read the type only from page facts. The title was never used, although `feed.py` and `docs/job-pipeline.md` do.
- **Fix:** both scraper phases use the title's stage. On import the full-time fallback never replaces a stored type.
- **Migration:** `d3e8b7c1f460` (data only) after `a2f02dd79159`. Its title pattern is a copy of the scraper's, so a later change there does not change it.
- **Left:** pages are read 500 a cycle, one cycle every three hours. A large backlog keeps pay, work style and descriptions empty for days. Raising the number needs the lease renewed during that phase.
