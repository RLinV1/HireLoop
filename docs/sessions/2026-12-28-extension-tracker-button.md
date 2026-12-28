# Add to Tracker only for jobs HireLoop doesn't have

- Raymond asked for this: the button showed on every page. It now hides on jobs HireLoop lists or tracks, and on pages whose address doesn't look like a job.
- The answer comes from the panel's existing `GET /autofill/resumes` call (`job_posting_id`), so there is no new route. If that call fails, the button shows: adding a job twice is harmless.

**Left:** a careers page with no job word in its address hides the button. HireLoop knows a listed job by its address, so the same job at another address still shows it.
