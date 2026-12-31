## Why

The Jobs page loaded every application, with the full listing and the sent resume, only to label its buttons. The phones did the same to count statistics. People who swipe a lot have thousands of rows.

## What Changes

- `GET /applicants/{id}/applications/stages` answers each application's job id, stage and applied date, from one query on the table's own key.
- The website's button labels, and the statistics on Android and iPhone, read it.
- A phone on an older self-hosted server falls back to the full list.

## Impact

API, website, Android and iPhone. No migration. The full list stays for the pages that show it.
