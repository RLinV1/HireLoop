# Public job lists for every major

- HireLoop now reads every Simplify category and all 34 Jobright lists, not only software. Raymond asked for jobs of every type, including Sales, Support and Management.
- On 2026-12-27 the 36 files held about 56,000 rows, 18,382 from the last two weeks. Only those are added. No job id appeared in two Jobright lists. About 1,000 were copies of one job in one place, which the existing check merges.
- Many of the Sales and Support rows are store and call-center work. If they crowd the Jobs page, `_FIELDS` in `scraper/workit_scraper/lists.py` is the place to cut.
- Workday refuses most requests from GitHub's and Google Cloud's servers (`scraper/docs/workday.md`). Going round that with proxies or a fake browser is ruled out. These lists bring its jobs in without asking Workday.
- English jobs only for now, Raymond's call. `shortlist.in_english` drops a title with a letter from another script or a clearly foreign job word, for boards and lists. On 2026-12-27 that was 125 of 17,226 list titles and 36 of the snapshot's 1,828; all were read by hand. A new foreign word goes in `_NOT_ENGLISH`.
- Left: roles for the new fields, onboarding tiles and the extension part of RLinV1/HireLoop#429.
