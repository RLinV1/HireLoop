## Why

The user found the sidebar's nine rows too many and asked for a shorter one (2026-12-25): Jobs with Companies, Experiences with Documents, and the profile on Home instead of a row of its own. They also asked for Home to show everything without scrolling.

## What Changes

- The sidebar has six rows: Home, Jobs, Auto Apply, Tracker, Documents, Passwords.
- Jobs and Companies are two tabs of one section. Resumes, Cover Letters and Experiences are three tabs of Documents. Every address stays the same.
- Home shows a profile card with an Edit button, shorter number tiles, five top matches and a smaller Activity, so a computer shows it all on one screen.
- A company card's Follow button is quiet until pressed, so a page of them no longer competes for attention.

## Impact

- `frontend/src/shared-ui/shell.tsx` (the HireLoop Auto Apply window draws the same rows), `frontend/src/app/(seeker)/home/`, `companies/`, `jobs/`, `resumes/header.tsx`, `frontend/src/components/stat-tile.tsx`.
- No API or database change.
