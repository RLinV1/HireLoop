## Why

Dependabot reported 41 alerts. 40 are in the website's development tools, most of them pulled in by the `shadcn` command.

## What Changes

- Update `shadcn`, `typescript-eslint` and the packages under them in `frontend/package-lock.json`. No version range in `package.json` changes.

## Impact

- Development tools only. The packages the live website runs change in two browser data lists (`caniuse-lite`, `baseline-browser-mapping`).
- The Pillow alert stays: it has no fixed version yet, and HireLoop does not use the part it is about.
