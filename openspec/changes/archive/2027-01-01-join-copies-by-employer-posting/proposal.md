# Join a job's copies by the employer's posting

## Why

Meow's board lists "Software Engineer - December 2026 Graduates". Simplify's list calls it "Software Engineer" and Jobright gives the full title with a jobright.ai link. A submit was recorded on Simplify's copy while Jobright's stayed In Progress (2027-01-01).

- Lists and `join_copies` compare titles, so the two never joined.
- `link_employers` found the employer's posting for Jobright's copy, then skipped it because another row held the link.

## What Changes

- Every stored copy that names one posting on the company's own board becomes one job, whatever its title. Applications move to it, and an admin can Restore.
- A list job whose title names the job differently takes the employer's link and title.
- Two postings stay two jobs.

## Impact

- `backend/app/scraper/lists.py`, `worker.py`. No migration, no new request.
- The board cycle now keeps the listed postings of companies with any open list job, not only Jobright's.
- A Jobright job at a company whose board HireLoop does not read still cannot be matched.
