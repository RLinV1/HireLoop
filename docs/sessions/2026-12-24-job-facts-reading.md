# 2026-12-24 Reading job postings: four small fixes

Changed: "Co-ops" titles are internships; the Jobs API sends no location when
the stored one is only a work model; the job's page says the years of
experience once; an office code shows its city. OpenSpec `job-facts-reading`.

Decided: a posting open to every level stays New Grad. A job holds one level,
and Experienced would hide it from Entry Level / New Grad. No safe rule.

Stored rows: the location and years fixes apply on deploy. Co-op and office
code rows fix themselves when their board or list is read again and imported.
Simplify and Jobright rows take their level from the list, not the title.
No `PAGE_VERSION` bump and no migration.

Left: `scraper/tests/test_lists.py` has one test that fails on Windows without
`PYTHONUTF8=1`; not touched here.
