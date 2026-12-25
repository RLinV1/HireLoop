## Context

Postings arrive through board reads and the public lists, all inside one round
of the `jobs` service. A row's `created_at` is when HireLoop first saw it; a
reopened posting keeps its row.

## Decisions

- The notice step runs at the end of each round, so several new jobs at one
  company make one notice.
- New means: row created after the follow, board date (when given) no more than
  a day before it, and no earlier row of the company with the same title and
  place (`scraper/same_job.py`, as the lists step compares).
- The follow row keeps the ids already judged and is locked while used, so
  repeated and concurrent runs send nothing twice. It commits before the email:
  a crash loses one email rather than sending two.
- Email uses the job alert's path and switch (SES, New Matches). Gmail notices
  are about applications and get no new kind.

## Risks

- A second opening with the same title and place as an earlier one is silent.
- With SES not set up, the notice is in the bell only.
