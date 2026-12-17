# 2026-12-16: a queue tab speaks for its job only on that job's pages

Branch `fix/queue-tab-job-mixup`.

## What changed

- Auto Apply kept one job per browser tab. If the applicant moved that tab to
  another job posting or site, the extension still credited drafts, saved
  answers, fill counts and the Submit to the queued job. A submit on a
  different job posting could mark the wrong job as Applied.
- `extension/src/queue.js` now has `postingOf` (reads the posting id from the
  address of Greenhouse, Lever, Ashby, Rippling, Workable, iCIMS, Oracle and
  Workday) and `ownsPage` (the page is on a site the queue let the tab fill,
  and has the same posting id where both addresses name one). `openJob`,
  `isQueueTab` and `filled` take the page's address. `landed` keeps one
  posting id per site in the tab's entry.
- `extension/src/background.js` passes the page's address to those calls and
  to `confirmSubmit`. The page at the time of the Submit press decides, so a
  thank-you page on another site still finishes the queued job.
- On any other page the extension acts as on a tab outside the queue: the
  application is tracked by its own link.
- Another job posting on the same hiring system is no longer filled
  automatically in that tab.
- Docs: `extension/README.md` (Auto Apply) and the `extension-autofill` spec
  (the requirement "A queue tab's state and fills stay with its job's form"
  now says this, with four new scenarios).

## Decisions

- Ask "is this the job's own page" at each use, instead of dropping the tab
  from the queue on the first move. A careers page, the form and the
  thank-you page often sit on different sites, and a move back must work.
- Where the address names no posting, the page counts as the job's own. A
  wrong "yes" there is the old behavior; a wrong "no" would lose a real
  submit.

## Left

- Known limit: a move from one hiring system to a different one is still
  treated as the job's own form, because careers pages lead there on purpose.
- Hiring systems whose address does not name the posting (for example
  SmartRecruiters) are guarded by site only.
- Checked in a browser: `npm run test:queue` passes.

## Checks

`npm test` in `extension/`: 294 tests pass. Lint passes.
`openspec validate --all --strict` passes.

## Pick up

Run `npm test` in `extension/`. To see it by hand, start a queue job on a
Greenhouse posting, move that tab to another Greenhouse posting and check
that nothing is filled and a Submit there is tracked by its own link.
