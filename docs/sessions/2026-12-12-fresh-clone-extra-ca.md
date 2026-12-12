# 2026-12-12: fresh clone could not build the stack

## What changed

- PR #23 defaulted the `extra_ca` build secret to `selfhost/no-extra-ca.pem`,
  but `.gitignore`'s `*.pem` rule kept that empty file out of git. A fresh
  clone with no `EXTRA_CA_FILE` failed `docker compose up --build` with
  "failed to stat selfhost/no-extra-ca.pem".
- Committed the empty file with a `.gitignore` exception
  (`!/selfhost/no-extra-ca.pem`), and noted why in the compose file and
  `selfhost/README.md`.

## Decisions

- A narrow exception, not dropping `*.pem`: the rule still keeps real keys
  and certificates out of git.

## Checked

- Fresh clone of `main`, keys generated: `docker compose build migrate` failed
  with the stat error. Fresh clone of the fix: `config -q` passes and the build
  gets past the secret into the Dockerfile.

## Left

- Nothing for this bug. `docker compose config` does not stat secret files,
  so only a real build catches this kind of gap.

## Pick up

`git ls-files selfhost/no-extra-ca.pem` must print the path.
