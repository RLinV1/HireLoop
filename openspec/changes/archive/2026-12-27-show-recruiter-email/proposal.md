# The recruiter's email shows on the card

## Why

A contact named in the posting showed only an Email link. The person could not read or copy the address without opening a mail app.

## What Changes

- The card shows the email address as text, under the contact's name and title. The Email link stays.

Pull request: `fix(web)`.

## Impact

- `frontend/src/app/(seeker)/jobs/[jobId]/person-card.tsx` and `connections.tsx`
