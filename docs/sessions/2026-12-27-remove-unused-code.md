# 2026-12-27: Remove unused code

## What changed

- Removed `lib/notification-groups.ts`, `sameOrder` in the skill groups and
  `SUPABASE_SCHEMAS` in `backend/alembic/env.py`. Nothing used them.

## How it was found

- Website files that no page imports, and names that appear once in the repo.
  The other hits were hooks that a framework calls by name.

## Left alone

- `home/next-up-hero.tsx`, `up-next.tsx`, `waiting.tsx` and
  `auto-apply/live-activity.tsx` are archived on purpose.

## Still open

- The routes for WorkIt's desktop app (`/apply-app` other than the sign-in ones,
  `/extension/rules`, `/extension/config`, the apply reports) have no caller in
  this repo. Some neighbours are live: the phone apps and the extension sign in
  through `/apply-app/sign-in` and `/apply-app/session`.
