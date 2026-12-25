# Similar jobs on a job's page (issue 366)

## Changed
- `GET /jobs/{job_id}/similar` and a "Similar Jobs" section at the foot of the
  job page (OpenSpec `similar-jobs`).

## Decisions
- Matched on role tags and title words, not on stored vectors. The first
  version used vectors, and a default stack has none (0 of 9,179 open postings
  on a real one). The user asked for it to work on their setup.
- The two title cut-offs and the filler words were picked by reading results
  for real postings.
- A copy is the same company and title (`same_job.py`'s reading) in any place,
  so one role opened in several cities shows once at most.

## Left
- Nothing.
