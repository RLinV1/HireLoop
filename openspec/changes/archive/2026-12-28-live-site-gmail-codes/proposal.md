## Why

The live site did not offer Fill Verification Codes From Gmail, because Google has not verified the app for reading Gmail. Raymond wants people there to use it now, and accepts Google's limits until then.

## What Changes

- The live site offers Fill Verification Codes From Gmail once its server has a Google client. It stays off until the user turns it on.
- Suggest Stage Changes From Gmail stays off the live site.
- Until Google verifies the app, each person sees Google's "unverified app" warning, and at most 100 people can ever connect.

## Capabilities

### Modified Capabilities

- `gmail-updates`: which Gmail switches the live site offers.

## Impact

`backend/app/services/gmail_codes.py`, `backend/app/routers/gmail.py`, the Gmail card in Settings, and the privacy texts. No migration and no new setting.
