## Why

The weekly website tour failed on `main` (run 52370214724, 2026-12-28). The role question built its tiles from the Role filter's roles, which leave out every role with no open posting, so on the tour's seeded stack Accountant, Nurse and Teacher were missing, against the onboarding spec. The landing page's reviews were two regions with the same name, the section and its scrolling track, so screen readers listed "What people say" twice and the tour's lookup found two.

## What Changes

- Onboarding's Role question, Job Preferences and the profile's role names read every role from `GET /jobs/roles`, which the API already served for onboarding, and fall back to the Role filter's roles when it does not answer.
- The reviews section is no longer named; its track stays the one "What people say" region.

## Impact

`frontend/` only. The Jobs page's Role filter and the phone apps' Swipe filters still list only roles with postings. No API change.
