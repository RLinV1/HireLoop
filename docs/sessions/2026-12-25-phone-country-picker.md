# The phone country is a country

Issue #352. `applicant_profiles.phone_country` now holds "Canada (+1)" or, as
before, "+44". One text value was kept because the extension already read that
form, so older extensions work with it too. The country list lives in
`frontend/src/lib/phone-countries.ts`; the server checks only the form.

**Before deploying:** apply migration `c7e2b9d41f60` (it widens the column from
4 to 80 characters; no rows are rewritten). It was checked offline only.

Left: not tried in a browser.
