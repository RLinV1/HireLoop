## Why

Checking the extension on real job postings meant running `live.mjs` once for each posting, by hand. There was no way to put a list of postings through Auto Apply in one run and keep a result for each.

## What Changes

- New developer script `extension/test/browser/batch.mjs`. It takes a JSON list of postings and an output folder, signs a new test applicant in to the extension in test Chrome against a local stack, queues the postings five at a time through Auto Apply, and writes one JSON result and one screenshot for each.
- It blocks every request to a job site that is not a read (GET, HEAD, OPTIONS, or a GraphQL query), so nothing is ever submitted. It lists what it blocked in `blocked.txt`.
- `extension/test/browser/stack.mjs` gets `confirmEmail`: when `MAILPIT` is set, `seedApplicant` opens the confirmation link from that mail catcher, for a stack that asks for confirmation.

## Impact

- Developer tooling only. Nothing in the extension, the server or the shipped files changes, and there is no change to what HireLoop does, so there is no spec delta (`skip_specs: true`).
