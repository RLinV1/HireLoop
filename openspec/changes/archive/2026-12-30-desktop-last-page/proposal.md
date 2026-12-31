## Why

Every start of the desktop app opened Home, so a person lost the page they were working on.

## What Changes

- The app remembers the path of the last page of the applicant's own on the website and opens it at the next start.
- A sign-in, session, password or admin page is never remembered, nor anything after ? in an address.
- Signing out or Change Server forgets the page. A page that answers with an error opens Home.

## Impact

The desktop app only: one more value, lastPage, in its settings.json.
