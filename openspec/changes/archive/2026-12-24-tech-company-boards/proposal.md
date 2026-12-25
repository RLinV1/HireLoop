## Why

Jobright lists jobs at large technology employers with a jobright.ai link only. Reading those employers' own job lists gives the Jobs page their own apply links.

## What Changes

- Company job boards for Amazon (student programs only), ByteDance and Intuit.
- New readers for amazon.jobs and TalentBrew careers sites; ByteDance is read by TikTok's reader.
- Their Job Site on the Jobs page is "company".
- TikTok and ByteDance postings are dated from their ids; a migration dates the stored undated ones.
- IBM, Infosys and CGI are left out: the first two refuse automated reads, CGI gives no posting date.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: three more employers' own job lists are read, and TikTok and ByteDance postings are dated.

## Impact

`scraper/` (readers, `boards.csv`), `backend/app/services/job_sites.py` and its filter, one data migration, `selfhost/NO-PHONE-HOME.md`.
