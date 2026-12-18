## Why

Filling live applications left too many fields empty: the extension gave up when a list lacked the exact saved answer, typed month and year where a full date was asked, and had no answer for "How did you hear about us?". An email and password the user typed over on a Create Account page were never saved. Auto Apply's tabs mixed with the user's own.

## What Changes

- When no option says the saved school, degree, major, location, graduation date or "how did you hear" answer, the closest option is picked and marked to check. Work authorization, sponsorship, country and self-identification answers are still never guessed.
- A New York City borough also tries "New York City", then "New York". "B.S." is picked beside "B.S.N."
- A graduation date box gets the full date first, then month and year. A day that was not saved is the 1st, marked to check.
- "How did you hear about us?" is LinkedIn until the user saves another answer.
- An email or password typed by hand on a Create Account form is saved when the user presses the site's button (`POST /site-accounts/typed`).
- The panel's Create Account box can show the password it filled.
- Auto Apply's tabs open in one "HireLoop" tab group per window (new `tabGroups` permission).
- The error for a missing site permission names the setting to tick.

## Impact

`extension/`, `backend/app/routers/site_accounts.py`, `backend/app/services/engine_profile.py`. No migration. The typed sign-in goes only to the server the user configured, over https pages only. The new permission needs a line in the store listing.
