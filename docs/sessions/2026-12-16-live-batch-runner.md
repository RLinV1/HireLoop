# 2026-12-16: a batch runner for real postings

Branch `test/live-batch-runner`.

## What changed

- New `extension/test/browser/batch.mjs <jobs.json> <output folder>`. It
  makes a test applicant on a local stack (`seedApplicant`), signs the
  extension in through the side panel, adds each job to that applicant's
  queue, and runs the queue five jobs at a time through the real Auto Apply
  code in test Chrome. A group gets up to 150 seconds, then a short wait for
  fills still running.
- Each job gets `<n>-<system>.json` (state, landing page, fields filled,
  required fields left blank with the matcher's key and reason, filled
  fields the page then lost, every frame's results) and a screenshot. The
  run also writes `summary.json` and `blocked.txt`.
- It blocks every request that is not to the local stack or the extension
  and is not a read: GET, HEAD, OPTIONS, or a GraphQL POST whose operations
  are all queries. So nothing is submitted, saved or uploaded on a job site.
  The blocked requests are listed, without their query strings.
- `PERSONA` picks the saved work answers (`citizen`, `student`,
  `canadian`). `HIRELOOP_API`, `CHROME_PATH` and `MAILPIT` are the others.
  `MAILPIT` makes `seedApplicant` in `stack.mjs` read the signup
  confirmation from the stack's mail catcher (`confirmEmail`); `real.mjs`
  and `live.mjs` use that too.

## Decisions

- Tooling only, so the OpenSpec change sets `skip_specs: true`.
- It queues jobs through the real worker code, the same as a person using
  Auto Apply, so a result is what a user would see.
- It never presses Submit, as the repo rules say.

## Left

- CI does not run it: it needs Chrome, a running stack and real postings.
  It was run by hand on several samples while the fixes of this week were made.
- The jobs list has to name job ids from the stack; there is no helper that
  picks postings yet.

## Pick up

Start the stack, make a `jobs.json`, then:
`CHROME_PATH=/path/to/chromium node test/browser/batch.mjs jobs.json out`
from `extension/`. Read `summary.json` first, then the `blank` and `lost`
lists in each job's file. `extension/README.md` (Test) has the details.
