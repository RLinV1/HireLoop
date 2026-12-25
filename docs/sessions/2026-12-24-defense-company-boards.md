# Defense company boards (2026-12-24)

**Changed:** readers for Phenom and BrassRing; board rows for BAE Systems,
General Atomics (GA-ASI is on the same site) and Teradyne; `web.cookie_opener`.

**Decisions:** Lockheed Martin and Qualcomm left out (their careers sites fail
the repo's robots.txt check; Qualcomm's Workday lists nothing). GA's internship
and international BrassRing sites are not added (mostly repeats, no
early-career roles). Details in `scraper/docs/providers.md`.

The import and the worker keep the first date of a BrassRing or Phenom posting
(`_MOVING_DATES`, `Provider.first_date`). One edited before HireLoop first read
it still shows that edit's date.

**Open:**
GA-ASI postings carry the company name "General Atomics", so a list's
copy named "General Atomics Aeronautical Systems" may not be matched to them.
The two new systems have no logo and are not in the landing page's list.
