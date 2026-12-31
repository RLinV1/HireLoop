# Read only the stages for the live updates

## Why

An open page asks for the application stages every 15 seconds. Each time, the web server read the whole applications list from the API, job postings included, and kept only the stages.

## What Changes

- `/api/application-stages` reads `GET /applicants/{id}/applications/stages`, the light read the Jobs page already uses.
- A failed read still answers an error, never an empty list.

## Impact

Website only. Nothing people see changes. No migration.
