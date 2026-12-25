## Why

My Profile saves a Work Location (#286), but the extension didn't read it, so "Where do you plan on working from?" was left for the applicant.

## What Changes

- A question asking where the applicant will work from gets the saved work location.
- With none saved it gets the home location, marked to check.

## Impact

- `extension/` only. It reads `profile.work_location`, which `GET /autofill/me` already returns.
