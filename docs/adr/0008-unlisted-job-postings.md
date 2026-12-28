# 0008. A job HireLoop does not list becomes an added job

Status: accepted.

## Context

An application must point to a job posting (its key is applicant and job
posting). Users apply to jobs that no scraped feed lists, and a record of
applications that leaves out those jobs is not a record.

## Decision

To track a job that is not listed, the user adds it by its link
(`POST /jobs/added-by-link`). HireLoop makes an **added job**: a published,
scraped-shape job posting with `job_postings.added_by_student` set, and only a
company, a title and the link. A status such as `unlisted` was tried and
dropped, because every query that reads open jobs had to special-case it.

- Job search and Scout never show an added job (`LISTED` in
  `services/postings.py` leaves it out). A user sees one only on their own
  tracker.
- A second user who adds the same link gets the same job posting, so the link
  stays unique. Each user sees the company and title they typed
  (`job_applications.company_name`, `title`).
- The description a user sends stays on their application too
  (`job_applications.description`), never on the shared posting. It is plain
  text of at most 60,000 characters. Each reader takes the posting's own
  description first, else that user's (`postings.SEEN_DESCRIPTION`,
  `seen_description`).
- When the scraper later finds a job with a matching link, the import fills in
  that posting and clears the flag. It never makes a second one.

## Consequences

- Each query that lists job postings to users must read `LISTED`. A query that
  misses it shows one user's job to others, so tests cover search and Scout.
- Links are compared after normalizing, and Greenhouse and Eightfold jobs also by job ID, so
  a listed job is not added again.
- Company briefs are shared between users, so they never read a user's
  description.
- Tailor and the ATS score take an added job through `postings.for_resume`,
  which answers it as that user sees it (`AddedJob`). Its keywords are cached on
  their application (`job_applications.keywords`), never on the shared posting.
- A closed scraped job is never reopened or retitled by an add.
- The enum value `unlisted` stays in `job_post_status`, unused. Postgres cannot
  drop an enum value in place, so removing it needs a migration that rebuilds
  the type.
