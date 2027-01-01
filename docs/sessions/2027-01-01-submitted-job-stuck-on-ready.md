# A submitted job no longer stays Ready (2027-01-01)

- Found in the 0.20.0 audit, fixed at Raymond's word. Released 0.19.0 has it too.
- The page's own 20 second timer stays for a submit that keeps the page. `STUCK_MS` (28 s) in `background.js` covers a submit that loads another page. It runs just after the last look for a confirmation, so the worker is still awake.
- Needs you, not Ready, on purpose: the server keeps a Ready job queued, and the next run opens it.
- `pressedJobs` is in `chrome.storage.local`, not session storage, because a restart of Chrome must not make a second submit possible. Entries are `applicant/job`, at most 500, and stay after sign-out.
- Left unknown on purpose: "Thank you for your interest" and "We received your resume" also appear on pages where nothing was sent. Those jobs now show Needs you.
- Still open: "Thank you for your application. Please verify your email to finish" counts as submitted.
