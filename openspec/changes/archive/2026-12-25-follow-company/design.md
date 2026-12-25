## Context

Postings arrive through board reads and the public lists, all inside one round
of the `jobs` service. A row's `created_at` is when HireLoop first saw it; a
reopened posting keeps its row.

## Decisions

- The notice step runs at the end of each round, so several new jobs at one
  company make one notice.
- New means: row created after the follow, board date (when given) no more than
  a day before it, and no copy that predates the follow or was told.
- The follow row keeps only the ids the user was told about, so a job whose
  facts arrive with a later page read is judged again. It is locked while used
  and commits before the email: a crash loses one email rather than sending two.
- An undated job waits for its page. Still undated, it needs a board whose
  first read did not include it (`job_sources.first_seen_at`).
- Copies are grouped by company and title words before comparing.
- Email uses the job alert's path and switch (SES, New Matches). Gmail notices
  are about applications and get no new kind.

## Risks

- After a preference change, jobs posted since the follow that now fit are told.
- A second opening with the same title and place as an earlier one is silent.
- If a board's first read found nothing, its first real job counts as a first-read
  job, and stays silent when its page gives no date either.
- With SES not set up, the notice is in the bell only.
