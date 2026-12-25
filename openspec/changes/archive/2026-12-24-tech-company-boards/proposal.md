## Why

Jobright lists jobs at large technology employers with a jobright.ai link only. Reading those employers' own job lists gives the Jobs page their own apply links.

## What Changes

- Company job boards for Amazon (student programs only), ByteDance, Intuit and CGI.
- New readers for amazon.jobs, TalentBrew careers sites and Njoyn; ByteDance is read by TikTok's reader.
- Their Job Site on the Jobs page is "company" (ByteDance: "TikTok", as its hosts already are).
- IBM and Infosys are left out: their sites refuse automated reads.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-sources`: four more employers' own job lists are read.

## Impact

`scraper/` (readers, `boards.csv`), `backend/app/services/job_sites.py`, `selfhost/NO-PHONE-HOME.md`.
