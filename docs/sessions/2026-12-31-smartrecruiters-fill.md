# SmartRecruiters: tracker match, resume, experience and education

Raymond reported four things on a City of New York posting: Add to Tracker on a job HireLoop lists, no resume attached, no experience or education, and a Title box that is a search list.

## What changed

- `extension/src/content/smartrecruiters.js` fills SmartRecruiters' own form. Its rules are in `extension/README.md`.
- `postingOf` in `background.js` turns the application page's address into the posting's, from a number in the page's script.
- `fill.js` sees a file name shown inside an upload box's shadow root, and `answers.js` counts that resume as sent.

## Decisions

- The extension presses an entry's Save. It only keeps the entry on the page; nothing goes to the employer until Next and Submit. `never-submit.test.js` holds it to the two Save buttons.
- When the site already holds an entry HireLoop can't match, nothing is added, as on Workday.

## Checked

On the real form in the built-in browser, with made-up data and stand-ins for the shared fill helpers: a resume, two jobs and a school were kept, and a second fill added nothing. Nothing was sent. The whole extension was not run on the real site.

## Left

Later steps of the form, after Next, were not tried.
