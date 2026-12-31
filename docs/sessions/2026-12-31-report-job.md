# Report a job, and pick which job to keep (2026-12-31)

- **Raymond's calls:** the merge window asks which job to keep, never which to delete, with two buttons (Cancel and Keep This Job) and one Are You Sure?. Only admins merge. Anyone else goes through the same choice and sends a report that changes nothing. A job can be reported for other reasons, with a note.
- Merging was already for admins only, in the API and in the Tracker. A test holds it.
- **One table for all reasons:** `duplicate_reports` gained `reason` and `keep_id` (migration `c6f2a9d4e1b8`). The route keeps its address, `/jobs/{id}/duplicates`.
- **Search:** it goes through a route handler (`/api/duplicate-options`), since server actions run one at a time and typing would queue them. It ranks full matches, then the same company, then the closest title, and uses `word_similarity` for typos.

## Left

- Apply the migration on a self-hosted stack by starting it; the deploy does it on the live site.
- The database tests and the screens were not run on this machine; GitHub runs the tests.
- A report for a closed job or a broken link closes nothing by itself. Two people marking a job closed from the extension still does.
