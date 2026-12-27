## Why

The website had unit tests for its pure modules only. Nothing opened its pages in a browser, so a page could break without a check failing, and nobody knew how much of its code the tests ran.

## What Changes

- A Website tour workflow runs the built website against the Compose stack in a real Chromium: it opens every page, presses its controls, and does whole jobs such as setup, a password reset and tailoring a resume.
- Two more copies of the site run against an API that refuses every save or every read, to check no page breaks.
- The run measures the website's own code, browser and server, and fails under 80% of its lines.

## Impact

- Tests, one workflow, dev dependencies and docs. The website people use does not change: source maps are built only with HIRELOOP_COVERAGE=1.
- The workflow takes about 35 minutes and runs only when the website, the seed or the Compose file changes.
