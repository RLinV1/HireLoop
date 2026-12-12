# 2026-12-12: Ashby fixes and a real posting in the demo video

Raymond asked to see the extension on a real posting (Quora, Full Stack
Software Engineer, New Grad, on Ashby) in the home-page video.

## What changed

- Matcher: "Graduation Date ... For most recent or in progress degree." got
  "B.S." because the degree rule came first. The degree rule now skips labels
  that name a graduation or completion date.
- Ashby's "Autofill from resume" box (an unlabelled file input above the
  form) got the resume, and Ashby showed "Oops! 2" while trying to overwrite
  the form. `scan.js` now marks a file input in a small box that says
  autofill, on a page with another file input, as `siteAutofill`; the
  matcher skips it.
- Date fields: Ashby's calendar stays open after the fill. Escape (take 3)
  and a press on the body (take 5) both close it but make Ashby drop the
  typed date; Ashby keeps a date only when a day is picked or Enter is
  pressed. The fill now only blurs (take 4): the date stays, the calendar may
  stay open. Open: close it without losing the date (pick the day in the
  calendar?).
- `live.mjs` `ALLOW_UPLOAD=1` lets Ashby store the resume file
  (ApiCreateFileUploadHandle, the S3 POST, ApiSetFormValueToFile). Every
  ApiSetFormValue and reCAPTCHA call stays blocked.
- Demo video: the practice application part is replaced by take 4 of the
  Quora clip with its own three narrated lines and a corner label. 91 s.

## Left

- On take 4 the panel counts 11 filled; the screenshot shows 10 plus the
  disability radio.
- The RC runs used a wrapper that confirms the test account through Mailpit
  because auto-confirm is off on Raymond's stack.
