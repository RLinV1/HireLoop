## 1. API

- [x] 1.1 Migration adding `phone_country` and `work_location` to `applicant_profiles`, checked offline, one head
- [x] 1.2 Schema: `calling_code` check for the phone country, blank clears both
- [x] 1.3 `/autofill/me` returns both; a resume phone with its own code drops the saved code
- [x] 1.4 Tests: PATCH, real Postgres round trip, `/autofill/me`, `_with_contact`

## 2. Website

- [x] 2.1 Phone Country Code and Work Location in Contact & Links, with hints and the refused-code message
- [x] 2.2 `callingCode` and `phoneText(phone, country)` with tests
