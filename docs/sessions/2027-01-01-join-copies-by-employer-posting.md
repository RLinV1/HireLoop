# Join a job's copies by the employer's posting (2027-01-01)

## What was wrong

Meow's "Software Engineer - December 2026 Graduates" was stored twice: Simplify's copy as "Software Engineer", Jobright's with the full title and a jobright.ai link. The submit landed on Simplify's; Jobright's stayed In Progress. Copies were compared by title, and `link_employers` skipped a posting another row held.

## What changed

`link_employers` now groups every stored row by the employer's posting (number or link, plus the Jobright match) and merges the copies with `merge_jobs`, no admin. A kept list job takes the employer's link and title. `run_cycle` hands over the boards of every company with an open list job.

## Decisions

- `merge_jobs`, not `move_applications`: it can be undone and stops list reads from reopening the copy.
- An unused list copy is left to `refresh_lists`, unless it holds the posting's link and the kept job needs it.
- A link never moves while a closed row outside the group names the posting, so an admin-closed job stays closed.
- An internship keeps its title when the board's does not say intern or co-op, unless the link has to move anyway.
- A list job takes the employer's title when it says more, such as "New Grad 2027", never when it says less: two postings listed under one short title must stay told apart.
- Where the employer gives several postings one title, a list's own words stay (Niantic's "PhD Localization Research Intern").
- "(PhD)" at the end of a title is a degree, not a place: the gazetteer knows PHD as New Philadelphia, OH, so a PhD job read the same as the one without.

## Left

- A Jobright job at a company whose board HireLoop does not read, or has not read yet, still cannot be matched to a submit on the employer's page.
- A copy closed as `gone_from_board` or `replaced` joins only while another copy of its posting is an open list job.
- `link_employers` reads every stored link once per batch of boards that has something to match.
- Postgres tests run only in CI here.

## Pick up

Rules and why: `docs/job-pipeline.md`, "Copies of one employer posting become one job".
