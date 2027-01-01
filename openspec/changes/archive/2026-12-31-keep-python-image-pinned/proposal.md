## Why

Dependabot's pull request #539 moves the API image from Python 3.12 to 3.15 and cannot pass: the backend and Scout pin Python 3.12 on purpose, and the image points uv at `python3.12`. Dependabot would keep opening pull requests like it.

## What Changes

- Dependabot no longer proposes a new major or minor Python version for the API image.
- `docs/ci.md` says so and lists what to change together for a real Python upgrade.

## Impact

`.github/dependabot.yml` and `docs/ci.md`. The image does not change: `python:3.12-slim` still gets 3.12's security fixes on each build that pulls it.
