# Report a job, and pick which job to keep

## Why

The merge window asked "Which One Do You Keep?" over the buttons Keep It and Delete 1, so the buttons contradicted the question. Only duplicates could be reported, from a menu that was easy to miss, and someone who is not an admin had no way to report two copies from the Tracker.

## What Changes

- The window says Select the Job to Keep, with Cancel and Keep This Job, then asks Are You Sure? once. Admin's report list asks the same way.
- Report Job, a flag on the job page and a row in every job's menu, takes a reason: a duplicate, no longer open, a link that doesn't work, wrong details, a scam, or something else. Each takes a note; something else needs one.
- For a duplicate the form suggests likely copies: the same company's jobs, and any job with the same title. The search reads titles, companies, places and pasted links, forgives a typo and shows where and when each job was posted.
- In the Tracker, people who are not admins get Report Duplicates on picked rows. They pick the job to keep and send it as a report; nothing changes until an admin acts.
- Admin's Duplicates tab is now Job Reports. It shows each report's reason and the reporter's pick.

## Impact

`POST /jobs/{id}/duplicates` takes `reason` and `keep_id`; a body without them means what it did. `GET /jobs/{id}/duplicates` also answers `posted_at` and `apply_url`. Migration `c6f2a9d4e1b8` adds two columns to `duplicate_reports`. Merging and restoring stay for admins only.
