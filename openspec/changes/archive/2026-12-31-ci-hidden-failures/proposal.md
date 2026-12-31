## Why

The 2026-12-31 audit found three small CI problems:

- In the job-postings scrape, `trim_feed ... | tee` ran under `bash -e` without pipefail, so a failed trim still passed and the untrimmed feed was published.
- The same job left the `contents: write` token in `.git/config` while the scraper read untrusted pages and uv installed every backend dependency.
- The Android emulator and desktop stack jobs ran `compose build api web`, but `api` has no build of its own (the `migrate` service builds its image), so an API build error showed up in "Start the stack".

## What Changes

- The scrape job runs its steps under `bash` (pipefail) and checks out without persisted credentials. The publish step keeps its own token.
- The two jobs build `migrate web`.

## Impact

CI only. No app change.
