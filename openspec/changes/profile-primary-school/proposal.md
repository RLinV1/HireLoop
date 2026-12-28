# My Profile shows the primary resume's school

## Why

The profile card showed the school with the latest end date from any resume. A user whose other resume lists a later date saw that school, not the one on the resume they marked Primary.

## What Changes

- The school, degree, class year and graduation year on the profile card come from the primary resume.
- The latest school of all resumes shows only when the primary resume lists none, or no resume is primary.

## Impact

- `frontend/src/lib/school-year.ts`, `frontend/src/app/(seeker)/profile/profile-facts.tsx`
