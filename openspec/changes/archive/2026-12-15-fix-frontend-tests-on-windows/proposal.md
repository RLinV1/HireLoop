## Why

On Windows, `npm test` in `frontend/` runs no tests and still exits 0. The
Windows shell does not strip the single quotes around the file pattern, so it
matches no files and the run looks like a pass.

## What Changes

- The `test` script quotes its pattern with double quotes, which work on
  macOS, Linux and Windows.

## Impact

- `frontend/package.json` only. App behavior does not change.
