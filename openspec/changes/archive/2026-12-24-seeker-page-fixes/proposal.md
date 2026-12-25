## Why

An audit of the signed-in pages found three small faults. In the dark theme the Home page's Waiting chart printed its tooltip white on a near-white fill, so it could not be read. A stored meeting link or sign-in page was printed as a link with no check of its scheme, so a row written another way than the API's own checks (an older check, a future email reader) could become a `javascript:` link. And Settings said "1 connections" after a one-person import.

## What Changes

- Labels on a fill that flips with the theme use the inverted surface (`bg-inverse text-on-inverse`), and a test keeps `bg-ink` from carrying a fixed white label again.
- A tracker event's Join Meeting link and a saved account's sign-in link print only when the address is http or https. The API keeps only http and https sign-in addresses too.
- The LinkedIn import counts one connection in the singular.

## Impact

`frontend/src/app/(seeker)/home/waiting.tsx`, `components/ui/company-tile.tsx`, `lib/web-href.ts`, `app/(seeker)/applications/tracked.ts`, `app/(seeker)/passwords/password-manager.tsx`, `lib/known-people.ts`, the LinkedIn settings card, and `backend/app/services/site_secrets.py`.
