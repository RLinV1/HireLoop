# 2027-01-01: USAJOBS as an optional source (issue #725)

## What changed

- `scraper/workit_scraper/lists.py` reads USAJOBS' search API (`data.usajobs.gov/api/Search`) for the Pathways hiring paths `student` (internships) and `graduates` (recent graduates), 500 a page, behind robots.txt like every list. Each job keeps its usajobs.gov page as the link, the agency as the company and the pay it states (`RateIntervalCode` PA, PH, PM, PW, BW).
- It runs only when a stack sets `USAJOBS_API_KEY` and `USAJOBS_EMAIL` (`backend/app/config.py`, `usajobs_credentials` in `backend/app/scraper/lists.py`), and never on the live site (`HIRELOOP_HOSTED`), set or not.
- `web.get(user_agent=...)`: USAJOBS wants the key holder's email as the User-Agent. Every other request still carries `web.USER_AGENT`.
- `usajobs` is a source and a job site (`services/job_sites.py`, the shared contract and its copies, the web's Settings > Job Sources). Migration `f2d8b6a4c917` allows it in `job_postings.source`: apply it before deploying.
- `selfhost/NO-PHONE-HOME.md`, the Compose file and `selfhost/.env.example` name the two settings.

## Decisions and why

- **Each stack's own key.** USAJOBS' API terms allow reusing its public data, commercially too, but forbid sharing or transferring a key. So the key is the self-hoster's, and the live site is refused in code, not only by leaving it unset.
- **Only the Pathways paths.** HireLoop is for internships and early-career jobs; the other paths are mostly experienced federal roles.
- **No description.** A usajobs.gov page is not on a hiring system the scraper reads, so `describe_lists` leaves it, as it does Jobright's. The API's `JobSummary` could fill it later.
- **Before Jobright** in `ORDER`: USAJOBS' link is the job's own page, Jobright's is not.

## What is left

- The test fixture (`scraper/tests/fixtures/lists/usajobs.json`) follows the response shape USAJOBS' API reference documents; no real answer was recorded, since reading one needs a key. The first round with a key is the live check: a changed shape fails the read ("USAJOBS answered no SearchResult"), with no job closed.
- `data.usajobs.gov`'s robots.txt could not be read from the cloud workspace. If it disallows the API, USAJOBS stays unread and the round logs "robots.txt disallows it".

## How to pick up

Request a key at developer.usajobs.gov, set both settings in `selfhost/.env`, restart the `jobs` service and look for `usajobs` in the round's `lists_complete`. Rules: `docs/job-pipeline.md`, "USAJOBS, with your own key".
