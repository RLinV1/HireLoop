## Why

The extension only works out a form's phone country code, from the phone or the home country, so it always marks it to check, and a number saved without a code by someone outside the US gets no code at all (issue #305). Forms that ask where the applicant will work from, such as Ashby's payroll-tax location question, are left blank because HireLoop has no saved answer (issue #286).

## What Changes

- Two optional profile fields: Phone Country Code (`phone_country`, saved as "+" and 1 to 3 digits; "44", "0044" and "+ 44" all save as "+44") and Work Location (`work_location`, free text up to 100 characters, empty means the home location).
- My Profile's Contact & Links shows and edits both. Work Location suggests cities as Location does. A code that is not a calling code is refused on Save, with "Enter a country code, such as +1 or +44."
- A saved code other than +1 stops My Profile printing a 10-digit phone as a US number.
- `GET /autofill/me` returns both in `profile`. When the resume header's phone is written with its own code, the saved code is left out, so the code comes from that number.

## Impact

`backend/`: migration `d3a7f5c1e842` (two nullable columns on `applicant_profiles`), model, schema, `routers/autofill.py`. `frontend/`: `profile-screen.tsx`, `profile-actions.ts`, `profile-links.ts`. The extension reading the two fields is a separate change.
