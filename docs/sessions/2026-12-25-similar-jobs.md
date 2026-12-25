# Similar jobs on a job's page (issue 366)

## Changed
- `GET /jobs/{job_id}/similar` and a "Similar Jobs" section at the foot of the
  job page (OpenSpec `similar-jobs`).

## Decisions
- Cut-off: cosine similarity 0.75 or more. The only threshold in the code is
  0.6 between a bank and a posting ("Strong overall fit"); two postings are the
  same kind of text and sit closer, so it is higher.
- A copy is the same company and title (`same_job.py`'s reading) in any place,
  so one role opened in several cities shows once at most.
- No exact fallback when the HNSW index returns few: the list is just shorter.

## Left
- The cut-off is untested on real embeddings. Check a few job pages on a stack
  with a provider and tune `MIN_SIMILARITY` (`queries/jobs/similar.py`).
