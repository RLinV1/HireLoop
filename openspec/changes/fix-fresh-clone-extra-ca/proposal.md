# Proposal

## Why

PR #23 made `selfhost/docker-compose.yml` default the `extra_ca` build
secret to `./no-extra-ca.pem`, an empty file beside it. The `*.pem` rule in
`.gitignore` kept that file out of git, so on a fresh clone with no
`EXTRA_CA_FILE` in `selfhost/.env`, `docker compose up --build` fails at once
with "failed to stat selfhost/no-extra-ca.pem".

## What Changes

- Commit the empty `selfhost/no-extra-ca.pem`, with a `.gitignore` exception
  (`!/selfhost/no-extra-ca.pem`) so the `*.pem` rule still ignores every other
  key or certificate.
- Say why the file is there in the compose file and in `selfhost/README.md`
  (Restricted networks).

Pull request: `fix(selfhost): commit the empty default CA file`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Packaging fix: the stack already meant to build with no extra CA.

## Impact

- `.gitignore`, `selfhost/no-extra-ca.pem`, `selfhost/docker-compose.yml`,
  `selfhost/README.md`.
