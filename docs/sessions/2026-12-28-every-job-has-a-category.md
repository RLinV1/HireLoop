# Every job has a category

- Raymond asked that each job can be categorized. 3,001 of the live site's 13,895 visible jobs (22%) had no role.
- 347 of them only waited to be filed again: the import reads a board again only when it changes. The `jobs` service now files every listed job again at start (`retag` in `import_jobs.py`).
- New words, a tier of broad words read last, and four roles: General Engineer, Construction Manager, Environmental & Safety Specialist and Other.
- Checked on the live titles: 661 of the 3,001 land in Other (4.8% of visible jobs), nearly all "Intern", "Team Member" and the like. Of 11,657 jobs that already had a role, 141 change, read by hand.

**Decided:** Other holds what a title says nothing about. This replaces "no match means no tag" (`docs/search.md`).

**Left:** Jobright's lists are split by field and Simplify's carry a category. Either could file more of Other, but the category is the list's guess, not the employer's title.
