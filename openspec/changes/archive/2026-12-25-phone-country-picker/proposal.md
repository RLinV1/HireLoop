## Why

The profile saved the phone's country as a code only. "+1" is both the US and Canada, and some forms list countries by name, so the extension could pick the wrong row (#352).

## What Changes

- My Profile's Phone Country is a searchable list of countries with their codes, saved as "Canada (+1)". A code alone still works, and codes saved before stay.
- The extension picks the saved country's own row when several share a code.

## Impact

- `backend/`, `frontend/` and `extension/`.
- Migration `c7e2b9d41f60` widens `applicant_profiles.phone_country`. It must be applied before the deploy.
