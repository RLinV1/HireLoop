# Saved answers and the In Progress stage

## What changed

- Pressing Fill on an application form tracks the job as **In Progress**.
- The extension saves the form's answers to the user's own server as they
  type, and puts typed answers back into empty boxes on the next Fill.
- After the user's own confirmed submit, the final answers replace the draft,
  with the resume and cover letter the form took.
- An applied job's page shows Key Information, Files and Answers.

## Decisions

- **Answers are saved before Submit.** Raymond asked for this so nothing is
  lost when an application is left unfinished. One switch turns it off.
- **Sensitive questions are never read.** `extension/src/content/answers.js`
  is the one place that decides, and a doubtful question is left out.
- **The stage menu cannot set In Progress.** Only the extension does.
- **A final copy is never overwritten**, so a late draft cannot change what
  the page says was sent.

## Found in the browser check

An applied job said "No resume sent yet" though its resume was recorded: the
page matched sent resumes against a job it had not loaded. It now matches on
the page's own job id.

## What is left

- Two migrations, `c8e4a7d2f915` and `e7b3c9a1d4f2`, run when the stack
  starts.
- The Tracker's Board view is its own pull request.
- Confirmation pages are checked on local fixtures, not on every hiring
  system.

## How to pick up

Run `npm test` and `npm run test:browser` in `extension/`, then
`test/browser/real.mjs` against a running stack.
