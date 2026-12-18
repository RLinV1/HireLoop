## Why

Applying to live postings showed five rough spots in the web app: a job card doesn't say which site the posting is on, "Did You Apply?" keeps asking after the extension saw the submit, a long Auto Apply error breaks the button row, the profile page has a School Year section nobody needs and a gap above Screener Facts, and the example location in onboarding is a small town.

## What Changes

- A job card names the site its posting is on (Greenhouse, Workday, LinkedIn), or "Company Site".
- "Did You Apply?" checks every few seconds whether the job is marked applied, and closes by itself when it is.
- An Auto Apply error sits on its own line under the buttons.
- The profile page drops School Year, and Screener Facts joins the list of groups. A note says "How did you hear about us?" is LinkedIn until the user sets another.
- Onboarding's example location is "New York, NY".

## Impact

`frontend/` only. The popup's check calls the app's own API (`GET /jobs/{id}/applied`), only while the popup is open and the page is visible. The profile note describes the default that the extension change of the same day sets.
