## Where the board's titles come from

`job_sources` keeps the link of every posting a board read saw, not its title.
Storing titles would need a migration and about 300,000 wider rows. Instead the
round's board cycle hands what it read, for companies with an open Jobright job
only, to the list step that runs right after it in the same process.

The match is not stored anywhere else: the job's row moves to the employer's
link, and the next round finds the Jobright listing on that row by company,
title and place.

A new Jobright job therefore waits for its company's next board read: a day at
most for most systems, longer on Workday.

## Why the job becomes the board's (`source` empty)

- `job_sources` already holds the link, so the board's two-read rule closes it. Jobright's list names a job for only 7 days, which would close it too early.
- The cycle's description step already reads any open posting in `job_sources`, so the job gains its description, pay and years.
- A board claiming a list's job by link already clears `source`.

## What counts as the same job

Season, year, work style and "new grad" synonyms are not part of a title's
words. Every other word is. To give a job a link, the level must also agree on
both sides, no stated season or year may differ, and exactly one posting may
fit. To drop a duplicate, a level only one side states is allowed, because both
sides are already known to be early career.
