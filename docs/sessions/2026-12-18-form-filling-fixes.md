# 2026-12-18: form filling, saved sign-ins and Jobs page fixes

Raymond tried Auto Apply on live postings and listed what went wrong.

## What changed

- **Extension**
  - A date box gets the full date first (`05/01/2027`), then month and year.
    A day that was not saved is the 1st, marked to check.
  - A New York City borough falls back to "New York City", then "New York".
  - "B.S." is picked beside "B.S.N."
  - When no option matches, the closest one is picked and marked to check
    (`closest` in `options.js`).
  - "How did you hear" is LinkedIn until the profile says otherwise.
  - The Create Account box in the side panel has Show and Hide for the
    password.
  - An email or password typed by hand on a Create Account form is saved when
    the person presses the site's button (`POST /site-accounts/typed`).
  - Auto Apply's tabs open in one "HireLoop" tab group per window. This needs
    the `tabGroups` permission (`store/LISTING.md`).
- **Web app**
  - "Did You Apply?" closes by itself once the extension reports the submit.
  - A job card names the site the posting is from.
  - The profile page has no School Year section, and Screener Facts sits in the
    same list as the other groups.
  - A long Auto Apply error sits under the buttons.
- **Resume parser**: a PDF with two spaces between all words no longer cuts
  "Computer Science" to "Computer".

## Decisions

- Work authorization, sponsorship, country and self-identification answers are
  never guessed: a wrong one is a false statement on an application.
- A typed sign-in is sent only on a trusted press of the site's own button, and
  only when it differs from what HireLoop filled. A new email is saved beside
  the old one and is filled first on the Sign In page.

## Left

- An education entry read before the parser fix keeps its short major until the
  person edits it or uploads the resume again.
