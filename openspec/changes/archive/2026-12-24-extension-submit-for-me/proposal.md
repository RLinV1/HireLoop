## Why

Raymond wants the jobs he swipes right on submitted for him ("it should auto submit for u for these jobs") and the accept-terms boxes ticked ("auto click on the accept terms"), both on by default ("no it should be default on"). The server now keeps both settings (`auto_apply` on `/autofill/me`); the extension has to act on them.

## What Changes

- Tick terms boxes: a fill ticks a box that only accepts the site's terms, privacy policy or data processing, shows it in the review to untick, and reports its words to the server with the fill. Boxes that state a fact about the applicant and marketing or SMS opt-ins are never ticked.
- Submit for me: the queue presses a Ready tab's one final Submit once, after the frame checks again that it has no bot check, password box or Workday steps. A press the page never confirms shows Needs you.
- The never-submit test allows exactly that one checked press.

Pull request: `feat(extension): Submit for me and Tick terms boxes`.

## Impact

- `extension/src/content/submit.js` (new), `fill.js`, `main.js`, `review.js`, `submitted.js`, `src/queue.js`, `src/background.js`, tests, the Chromium queue test, docs that said the extension never submits.
