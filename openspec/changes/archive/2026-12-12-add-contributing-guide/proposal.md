## Why

A person who wants to contribute had no single page with the set-up and test commands for each part. They were spread across five `CLAUDE.md` files and two READMEs, and the backend's database tests skip quietly without a local Postgres. Also, the extension's `npm run lint` was a shell loop with `&&` and `for ... do`, which breaks on Windows, against the repo's cross-platform rule.

## What Changes

- New `CONTRIBUTING.md`: set-up and test commands per part, the test database command, and short pointers to the pull request rules in `CLAUDE.md`.
- `README.md` Development lists the test commands and links the guide.
- The extension's `lint` script becomes `node scripts/lint.mjs`, which checks the same files and fails the same way on every platform.
- Root `CLAUDE.md` lists `CONTRIBUTING.md` among the docs.

## Impact

- `CONTRIBUTING.md`, `README.md`, `CLAUDE.md`, `extension/package.json`, `extension/scripts/lint.mjs`. No app behavior changes.
