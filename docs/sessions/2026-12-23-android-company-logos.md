# 2026-12-23: Android, company logos on the deck's cards

Branch `feat/android-company-logos`. Round 10.

## Decision

`android/CLAUDE.md` listed logos as open, waiting on a decision about fetching third-party images. The stack already keeps each company website's icon (`backend/app/routers/company_logos.py`), the same one the Jobs page falls back to, so the app draws that and nothing from another site. The app still talks only to the server its user typed.

## What changed

- `JobCard.companyDomain`; `HireLoopApi.logo(domain)`.
- `Logos.kt`: decode at most 192 px a side, refuse over 4096 x 4096 pixels, cache 200 (a miss is cached too), cleared at sign-out.
- `SwipeScreen.kt`: `CompanyTile`, through a `LocalLogos` composition local.
- `android/e2e/seed.py`: `company_domain` "<company>.example" on every posting, and a 16 px indigo PNG for each in `company_logos` (fresh, so the route serves it with `COMPANY_LOGOS=0`).

## Security pass

- No token goes with a logo request (the route is public; asserted in `HireLoopApiTest`).
- The domain must match the server's own `DOMAIN` pattern before it is put in a path, so nothing like `../autofill/config` is asked (asserted).
- Only `image/*` answers up to 512 KB are read, and the decoder refuses huge pixel counts before allocating.
- Redirects stay off (the shared client), so a logo answer can't lead elsewhere.

## Tests

- `core`: `HireLoopApiTest.aLogoComesFromTheServerWithNoToken`, `aLogoThatIsntASmallImageIsNone`.
- Emulator: `SwipeTest.theTopCardShowsItsCompanysLogoFromTheServer`.

## Left

- An SVG icon isn't drawn (Android's decoder reads bitmaps); the letter shows.
