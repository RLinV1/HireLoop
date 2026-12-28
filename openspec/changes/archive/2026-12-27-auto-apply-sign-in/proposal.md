# Press Sign In once during Auto Apply

## Why

Auto Apply filled the saved email and password on a site's Sign In form, then waited for a person. Raymond asked for it to sign in by itself (2026-12-27).

## What Changes

- In a tab Auto Apply opened, the extension presses the Sign In button of a form that holds the saved account, under the Create Accounts for Me setting.
- One press for each site and account. A refused password is never pressed again until the site lets the applicant in, so an account cannot be locked by retries.
- CAPTCHAs, code boxes, an error on the page, two saved accounts or two Sign In buttons leave it to the applicant.

## Impact

Extension, and three sentences on the website (Settings, Privacy, Terms). The phone and desktop apps show the website.
