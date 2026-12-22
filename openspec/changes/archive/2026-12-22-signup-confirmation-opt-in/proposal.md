## Why

A new self-hosted install asked each new account to open a confirmation email
that only the bundled Mailpit inbox receives. On a private machine that step
proves nothing and stops people at sign-up.

## What Changes

- The Compose stack and `selfhost/.env.example` default to
  `AUTH_AUTOCONFIRM=true`: a new account can sign in at once.
- `AUTH_AUTOCONFIRM=false` in `selfhost/.env` asks for the emailed link.
- The live site's host files keep confirmation on when `.env` does not name the
  setting, and both cloud guides say to set it to `false`.

## Capabilities

### New Capabilities

### Modified Capabilities

- `account-signup`: confirmation is off by default on a self-hosted stack.

## Impact

`selfhost/`, `infra/*/host/`, `docs/auth.md` and CI. An existing install keeps
the value its `.env` already has.
