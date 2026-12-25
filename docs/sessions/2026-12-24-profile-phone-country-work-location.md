# 2026-12-24: phone country code and work location on the profile

Issues #305 and #286.

## What changed

- `applicant_profiles` gains `phone_country` (VARCHAR(4)) and `work_location`
  (VARCHAR(100)), both nullable (migration `d3a7f5c1e842`, after
  `c8e2f4a7b915`). Apply it before the deploy: the profile and
  `/autofill/me` answer 500 until the columns exist.
- `schemas/profile.calling_code` stores a phone country as "+" and 1 to 3
  digits ("44", "0044", "+ 44" and "(+44)" give "+44"); anything else is a
  422 "Enter a country code, such as +1 or +44". Blank clears either field.
- `GET /autofill/me` returns both inside `profile`. When an upload's header
  phone is written with its own code, `_with_contact` clears `phone_country`
  so the code is read from that number, not from another phone's saved code.
- My Profile, Contact & Links: Phone Country Code (after Phone) and Work
  Location (after Location, with city suggestions). `callingCode` in
  `lib/profile-links.ts` checks the code on Save as the API does. A saved
  code other than +1 stops `phoneText` printing a 10-digit phone as a US
  number.

## Decisions

- A calling code rather than a country: the extension's fact is the code,
  and US and Canada share +1, which forms treat the same way.
- A text box with "+1" as the hint, not a country list: simpler, and the
  API normalizes what is typed.
- Work Location is free text like Location. Empty means the home location;
  the extension should fill that with a flag to check.

## Left

- The extension reading the two fields (`extension/src/content/profile.js`
  `buildFacts`: use `phone_country` as is with no check flag when saved; use
  `work_location`, else `location` flagged to check, for "where will you
  work from" questions). Another helper owns `extension/` this round.
- The phone apps show the website's profile page, so they need no change.

## Tests

`uv run pytest -q tests/test_profile.py tests/test_autofill_helper.py
tests/test_autofill_helper_unit.py tests/test_autofill_resumes.py` (real
Postgres), `npm test`, typecheck, eslint, prettier.
