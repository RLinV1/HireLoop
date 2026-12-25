## Why

A job seeker cannot take their applications out of the Tracker, for a spreadsheet or their own records (issue #330).

## What Changes

- The Tracker gets Export CSV beside the layout switch. It downloads the applications the search and filters show, in the layout's order.
- The file is built in the browser from what the Tracker already loaded. There is no Last Updated column: the data has no such date.

## Impact

`frontend/src/app/(seeker)/applications/` (`export-csv.ts`, `export-button.tsx`), `lib/save-file.ts`, a download icon. No API change.
