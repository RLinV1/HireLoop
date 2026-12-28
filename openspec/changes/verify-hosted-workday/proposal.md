## Why

Workday rate limits affect the GitHub runner and the live Google Cloud worker differently. We need a direct, read-only way to check each environment and a second source when employers advertise one.

## What Changes

- Keep the paged Workday JSON search and add an optional reader for employer-advertised sitemaps.
- Confirm a sitemap listing's date on its public job page. Let only a complete board read advance closure evidence.
- Add a read-only Workday comparison to the GitHub snapshot workflow and expose the same mode to the jobs service.
- Distinguish unavailable robots files from explicit exclusions and parse iCIMS sitemaps as XML.

## Capabilities

### Modified Capabilities

- `job-sources` adds hosted Workday diagnostics and an optional direct source.

## Impact

Workday and iCIMS readers, scraper state, the snapshot workflow, and jobs-service configuration.
