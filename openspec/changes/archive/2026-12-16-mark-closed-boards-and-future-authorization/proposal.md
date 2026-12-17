## Why

A larger run on real postings found two kinds of mistake. When a job closes, iCIMS sends the address to its job search with `notFound=1`, and Greenhouse sends it to the company's board with `error=true`. The extension showed those tabs as Needs you, not Closed. Two work questions also got a wrong answer: "Will you in the future require authorization to legally work in the United States?" gave a US citizen Yes, and "Are you permanently authorized to work ...?" ignored whether the applicant needs sponsorship.

## What Changes

- A queued posting that iCIMS sends to its job search with `notFound=1`, or that Greenhouse sends to the company's board with `error=true`, is reported Closed. A Greenhouse job page is never read as closed from that flag.
- "Will you in the future require authorization to legally work in the United States?" is answered as a sponsorship question: a citizen gets No, a student who needs sponsorship gets Yes.
- "Are you permanently authorized to work ...?" is answered from whether the applicant can work without sponsorship, so a student who needs sponsorship gets No.

## Impact

- `extension/src/content/job.js` and `extension/src/content/matcher.js`, with tests in `extension/test/queue.test.js` and `extension/test/live-questions.test.js`.
- `extension/README.md`: the Closed bullet.
- No server change.
