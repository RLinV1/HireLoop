# Hide AI training gigs

## Why

HireLoop is for finding full-time jobs and internships. The public lists also carry AI training gigs: paid tasks for people who rate, label or write text for AI models, and survey studies. Removing a gig company's board from the catalog does not stop these, because they arrive through Simplify, Jobright and other lists.

## What Changes

- Every list of jobs leaves out AI training gigs: the Jobs page, its count, Best Match, Home, similar jobs, job alerts and auto apply's matches.
- All Filters has **Show AI Training Gigs**, off by default (`?ai_training=true`). The phone apps get the same choice from the shared contract.
- Saved and applied jobs, a job's own page and a company's own page are unchanged.

## Impact

- `backend/app/services/ai_training.py` holds the title and company rules. No migration and no saved setting.
- A gig is told by its title, so a gig with an ordinary title can still show.
