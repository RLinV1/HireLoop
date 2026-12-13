# 2026-12-12: contributing guide and cross-platform extension lint

## What changed

- New `CONTRIBUTING.md`: set-up and test commands for each part, the test
  Postgres command, and pointers to the pull request rules in `CLAUDE.md`.
- `README.md` Development now lists the test commands and links the guide.
- `extension/package.json` `lint` runs `node scripts/lint.mjs` instead of a
  shell loop that broke on Windows.

## Decisions

- The guide links to the `CLAUDE.md` rules instead of copying them, so there
  is still one place to change each rule.

## Left

- No CI job runs the backend, frontend, extension or scraper tests on pull
  requests yet; PR #94 adds one.

## Pick up

`cd extension && npm run lint` must print "30 files pass the syntax check."
(the count grows with the scripts).
