## Why

An audit on 2026-12-24 found one security gap and a set of accessibility faults. The website's password sign-in called the auth service directly, which had no limit on wrong passwords: 200 in a row for one email were all answered. The API's own limit (5 per email in 15 minutes) covered only the extension and the phone apps. In dark mode, brand-coloured words and white words on filled buttons fell under the 4.5:1 contrast that WCAG AA asks for, on every page checked.

## What Changes

- The website's sign-in and Settings' current-password check go through the API's sign-in route, so its limits cover them. The web server names the browser it signs in for, so people do not share one address's limit.
- Every page also forbids plugins and a changed base address in its Content-Security-Policy.
- Dark mode has its own lighter colours for words in brand, green and red, and darker fills under white words. A test measures both themes.
- Links inside a paragraph are underlined, the search filters say their name and how many are picked, job cards stop adding a landmark each, the Swipe tab has a main heading, and Skip to Content works on a page that is not found.

## Impact

- Backend: `routers/autofill.py` (the address a sign-in is counted under).
- Frontend: sign-in, change password, theme tokens and the shared pieces named above.
- Someone who types a wrong password 5 times waits up to 15 minutes, or resets the password.
