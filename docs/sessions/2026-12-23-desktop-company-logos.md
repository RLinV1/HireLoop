# 2026-12-23: desktop, company logos on the deck's cards

Branch `feat/desktop-company-logos`.

## Decision

Same as the Android app (#241, `docs/sessions/2026-12-23-android-company-logos.md`):
logos come only from the user's own server (`GET /company-logos/{domain}`),
the icon the Jobs page shows, never from the employer's own logo address.

## What changed

- `JobCard.company_domain`; `HireLoopApi.logo(domain)` returns the type and
  bytes, or null.
- `src/core/logos.ts` (`LogoCache`, `dataUrl`): kept per session in the main
  process, 200 domains, misses kept, failures asked again, cleared at
  sign-in, sign-out and a refused session.
- New IPC channel `hireloop:logo` (domain checked as text up to 253).
- Card: a 36 px company tile with the letter (`companyLetter` in
  `job-format.ts`), replaced by the logo once the image loads.

## Security pass

- No token goes with a logo request (unit and e2e tests assert it), and
  redirects are refused as for every call.
- The domain must match the server's `DOMAIN` pattern before it is put in
  the path (so `../autofill/config` is never asked; tested).
- Only image/png, jpeg, gif, webp, x-icon and svg+xml, up to 512 KB, read
  with a capped stream reader; anything else is the letter. The window gets
  a `data:` URL, which its CSP allows only in `img-src`; an SVG drawn by an
  `<img>` runs no script and loads nothing.

## Tests

- Unit: `test/api.test.ts` (3 logo tests), `test/logos.test.ts` (5).
- e2e (stand-in): a logo for Acmeworks, the letter for Brightwave, Undo
  served from the cache (one request), no Authorization header.
- e2e (stack): the top card shows a logo from the seeded `company_logos`.

## Left

- iOS has no logos yet (next PR).
