# Merge Jobright's copies of jobs another list has

## Why

Raymond had one Loop job twice in the Tracker: "AI Software Engineer New Grad" from Simplify, with the employer's link, and "2027 New Grad / AI Software Engineer (NY)" from Jobright, which opens jobright.ai first. Four causes:

- A title ending in the posting's city, a length ("4 Months"), "I" for "1" or "Engineering" for "Engineer" in an internship made two jobs.
- A company paired to its board by website (JLL, Rocket Lab) no longer matched its own plain name on the other lists.
- Once any user saved or applied to a Jobright job, it stayed open beside the employer's copy, for everyone.
- Loop's own job board was not in the catalog, and a bank also named Loop was.

Jobright's public page does not name the employer's link (checked 2026-12-31: it needs a sign-in), so HireLoop still finds it on the other lists and the employers' boards.

The whole set of links was then checked (28,320 postings). A link's posting number was guessed from the last long number in it, which on ADP is the company's id: 153 real jobs on ADP, Workday and Taleo were hidden as copies of others, and 361 repeated links were missed.

## What Changes

- The posting number is read where each hiring system puts it, and one list's own repeats are joined.
- Those title differences no longer make two jobs.
- A Jobright job is also compared by its plain company name with the other lists' jobs, and seven more company names are paired.
- A Jobright job a user works with takes the link of the one copy that fits, and keeps its id, application and documents. The unused copy closes.
- Two copies people already work with become one job, and a person on both keeps one application, with its history (Raymond's call, 2026-12-31).
- Loop's Rippling board joins the catalog. It lists the three New Grad jobs Jobright named. The bank's board is named Loop Financial, and a dead Greenhouse board named Loop goes.
- Jobright company names written as `[Name](address )` are read as the name (30 rows).

Measured on the lists of 2026-12-31 (13,498 Jobright jobs from two weeks): 209 match another list's job, up from 160, and none of the 160 is lost.

## Impact

- `backend/app/scraper/same_job.py`, `lists.py`, `backend/app/services/location_resolver.py`, `scraper/boards.csv`. No migration, no new request.
- Joining two applications cannot be undone. Where both hold sent answers, only the kept application's stay. Two tailored resumes both stay.
