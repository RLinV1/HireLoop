# Get through Eightfold applications

## Why

Auto Apply stopped on Lockheed Martin's posting page (Eightfold). The page has a hidden resume upload that only scores how well the person matches the job. HireLoop took it for the application form, so it never followed Apply Now. On the form itself a privacy notice waited for I Agree, and four questions stayed blank or wrong: the source, its Details, the minimum age and the visa status.

## What Changes

- An upload that only scores a match is not a form and gets no resume, so the queue follows Apply Now.
- The I Agree of an open privacy or terms notice is pressed, shown in the review and kept with the application. Raymond asked for this (2026-12-27).
- The source question falls back through a fixed order when the saved answer is not listed, and the Details list it opens is filled.
- "Are you 16 years or older?" is always Yes. "If yes, please indicate Visa status" follows the saved work authorization.
- An upload box the page draws again after taking the resume does not get it a second time.

## Impact

- `extension/src/content/`: `scan.js`, `apply-link.js`, `matcher.js`, `options.js`, `profile.js`, `fill.js`, `submit.js`
