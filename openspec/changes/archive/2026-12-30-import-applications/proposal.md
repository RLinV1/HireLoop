## Why

Someone who already tracks jobs in Simplify, Huntr, Teal or a Google Sheet had to add each one by hand (issue 575).

## What Changes

- Import CSV on the Tracker reads a CSV, matches its columns, shows every row and adds the ones the person confirms
- A job already on the Tracker is never added twice or moved back
- Imported jobs have their own daily limit, 500, beside the 50 for jobs added one by one

## Impact

`applications/import-csv.ts`, `import-applications.tsx`, and an `imported` field on `POST /jobs/added-by-link`. No migration. The file is read in the browser and never uploaded. Port sync: the phones show the website's Tracker page; Windows and Mac show the website.
