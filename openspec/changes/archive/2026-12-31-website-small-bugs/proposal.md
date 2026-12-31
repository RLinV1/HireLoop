## Why

The 2026-12-31 audit found five small website bugs:

- Not Interested on a saved job took it off the Tracker without saying so, and Undo deleted the job's row, so the bookmark was gone.
- When Auto Apply's settings could not be read, turning Auto Apply on skipped the consent question and showed the switch On while the server still had it off.
- When Supabase could not be reached, Sign Out kept the session cookies, and the login page sent the user straight back home.
- On a narrow screen, the experience intake's draft sheet did not take the focus, so Escape did nothing and Tab moved through the page behind it.
- A dropped connection while creating a Tracker event replaced the page with the error page and lost what was typed.

## What Changes

- Not Interested on a saved job says it leaves the Tracker, and Undo saves it again.
- Only a read that says Auto Apply is on skips the consent question.
- A failed sign-out falls back to forgetting the session in this browser.
- The draft sheet takes the focus when it opens and gives it back when it closes.
- Create Event shows "Could not reach the server." and keeps the form.

## Impact

Website only. No API change, no migration. The apps show these pages as the website does, or ask for consent every time (Android, iPhone).
