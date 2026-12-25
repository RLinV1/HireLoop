## Why

Jobs found through Jobright link to jobright.ai. Reading an employer's own
board gives the posting a direct link. The user asked for BAE Systems,
Lockheed Martin, General Atomics, Qualcomm and Teradyne.

## What Changes

- New reader for Phenom career sites (BAE Systems).
- New reader for BrassRing talent gateways (General Atomics, GA-ASI included).
- Board rows for BAE Systems, General Atomics and Teradyne (SuccessFactors).
- The Jobs page's Job Site offers Phenom and BrassRing.
- Lockheed Martin and Qualcomm are left out: their careers sites refuse the
  scraper's robots.txt check.

## Capabilities

### Modified Capabilities

- `job-sources`: two more hiring systems are read.

## Impact

`scraper/` (readers, `boards.csv`, `web.cookie_opener`), the shared Job Site
options and their copies, `backend/app/services/job_sites.py`. No schema
change and no new kind of outbound call.
