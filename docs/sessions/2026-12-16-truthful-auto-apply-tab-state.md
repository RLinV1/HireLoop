# 2026-12-16: Auto Apply tabs say only what they know

Branch `fix/auto-apply-tab-state`.

## What changed

- A posting that its hiring system says is closed (Lever, Ashby,
  Greenhouse, Workable, Oracle; `closedPosting` in
  `extension/src/content/job.js`, read from the top page only) is reported
  to the server with the `closed` outcome. The tab's badge says "This job
  posting is closed", the side panel says so, and `run/status` leaves the
  tab out, so the web app's list drops it. If the server does not take the
  report, the tab shows needs you and stays.
- Each queue tab now keeps `synced`: whether the server took its state. A
  state it missed is sent again with the next report. A submit it missed
  leaves the tab as it was, with the "couldn't tell your server" badge.
- When the applicant's saved data cannot be read, the page reports needs
  you for all its fields instead of hanging on filling. When the server
  cannot name the applicant, the tab shows its state and sends it later.
- `countLeft` in `extension/src/content/fill.js` replaces the count in
  `main.js`. A fill that touched no field is a page with no form. A fill
  where only the email box was filled is an account step. Neither is Ready.
- A top page with an embedded form and no fields of its own waits 45 seconds
  (`FRAME_REPORT_MS`) before it reports, so the form's own report comes
  first.

## Decisions

- Honest over tidy: a tab that does not know says needs you, never Ready.
- Only the top page decides that a posting is closed, and only from the
  hiring system's own wording or address, so a company's page that says
  "closed" does not count.

## Left

- The closed wordings and pages came from real postings. Other hiring
  systems word it differently and are not read yet.
- The 45 seconds is a guess that a late form is up by then.

## Pick up

`npm test` and `npm run lint` in `extension/`. Tests: `countLeft` in
`test/fill.test.js`; closed posting, resend and applicant cases in
`test/queue.test.js`.
