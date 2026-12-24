## Why

Testing the app at phone width showed the Companies page's cards running past
the right margin, stretched by a long company name. The LinkedIn import was
also dated in UTC, so an evening import in New York showed the next day.

## What Changes

- The company list keeps one column no wider than the page on a phone.
- The import date is the viewer's own day.

## Impact

`frontend/src/app/(seeker)/companies/page.tsx` and
`frontend/src/app/(seeker)/settings/integrations/linkedin-connections.tsx`.
