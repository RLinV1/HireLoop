## Why

Raymond ran Auto Apply on a City of New York posting and the form stayed empty; Fill by hand looked just as dead. Three causes, all seen on the real form:

- The posting's only apply link reads "I'm interested". The extension never followed that wording, so Auto Apply stopped on the posting page.
- Saved jobs and schools were added before the contact boxes, so the name, email and phone stayed empty for about 20 seconds.
- A content script can't read a custom element's JavaScript properties. The code read `value` that way, so every picked title, company, school and date counted as missed, and the country code list opened over the form. The test fixture set those properties, which hid it.

## What Changes

- On `jobs.smartrecruiters.com`, an "I'm interested" link to SmartRecruiters' own application form is followed like a plain Apply link. It only opens the form. Everywhere else the wording is still left to the user.
- The contact boxes are filled before the job and school entries.
- A resume the site refuses is marked as needing the user. The site keeps its name in the box after a failed upload, so HireLoop called it filled.
- Picks, dates and the country code are read from the element's `value` attribute, which the site keeps in step.

## Impact

Extension only. No API change, no new request or Chrome permission.
