## Why

The Tracker opened on the list, the board could not select or delete, an application past In Progress could not be deleted at all, and cards cut long titles, so two jobs at one company looked the same.

## What Changes

- The Tracker opens on Board View. Links to one stage still open the list.
- Cards show the whole title.
- Cards, and whole columns, can be selected. The selection offers Status and Delete.
- Delete works at every stage, through a new API route.

## Impact

The Tracker page, `DELETE /applicants/{id}/applications/{job_id}/record`. No migration.
