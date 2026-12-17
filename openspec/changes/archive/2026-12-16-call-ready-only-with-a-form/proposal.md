## Why

Auto Apply said Ready for pages that hold no application. A TikTok job description was marked Ready because of the language picker in its footer. An iCIMS first step that asks only for email and phone is a sign-in step, but only an email-only step was recognised. And a queued TikTok posting opened on its job description, not on its application.

## What Changes

- A page whose only answered fields are its own pickers (language, country, location, city, state) holds no application. The tab shows Needs you, not Ready.
- A first step that asks only for email and phone is a sign-in step and is never Ready. Before, only an email-only step counted.
- A queued TikTok posting (`lifeattiktok.com/search/<id>`) opens on its application (`/resume/<id>/apply`). That page asks the applicant to sign in to TikTok. The extension never signs in.

## Impact

- `extension/src/content/fill.js` (`countLeft`) and `extension/src/queue.js` (`formUrl`).
- `extension/README.md`: the form address list and the Ready and Needs you wording.
- No server change.
