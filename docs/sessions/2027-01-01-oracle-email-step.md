# Auto Apply presses Next on Oracle's email step (2027-01-01)

- Raymond reported it with a BNY job and asked for the build: the email and terms were filled and Next stayed unpressed.
- Cause: `pressNext` knew only Workday's buttons, and `main.js` called it only on Workday.
- `emailStep` in `submit.js` finds the step by its Cancel button's `data-qa="emailVerificationCancelButton"`, which the live BNY page had that day. Oracle's career sites also run on companies' own addresses, so the hostname is not used.
- After the press, `followOracle` fills each new step by itself. A step counts as new when the email form goes or the address's path changes.
- Left for the person: the emailed code, and Next on every later Oracle step. Oracle's code comes from the company's own address, not Oracle's.
- The code page in `test/fixtures/oracle-email.html` is a guess: nobody has read the real one. Next was never pressed on a real site in testing, because it can create a candidate profile.

## Auto Apply did not submit after ticking a box

- Found while testing the above in Chromium. `el.click()` on a checkbox makes an input event with `isTrusted` true, so `watchTyping` took HireLoop's tick for the person's, and `blocked` said "typing" for 5 seconds. Nothing tried again, so the tab stayed Ready.
- `safeClick` now sets `globalThis.__jfhOwnClick` while it clicks, and `watchTyping` skips those events.
- The browser test missed it because its settings had no `submit_without_review`, which the server always sends with Submit for me. It sends it now.
- Still open, and it matters more now that these forms are sent: a required box that states a fact about the person ("I acknowledge that I am legally entitled to work in the United States") is ticked whatever they saved (`FACT` in `submit.js`).
