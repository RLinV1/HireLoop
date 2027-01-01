# selfhost-smoke-test Specification

## Purpose

Checks that a running self-hosted stack works end to end, and cleans up after itself.

## Requirements

### Requirement: The smoke test leaves no account behind

`selfhost/smoke_test.py` SHALL delete its throwaway account, unless `--keep-user` is given. When sign-in failed, it SHALL delete it through the Supabase admin API with `SERVICE_ROLE_KEY` from `.env`, and it SHALL never print that key.

#### Scenario: Sign-in fails

- **WHEN** the new account cannot sign in
- **THEN** the test fails, and the account is deleted with the service key

#### Scenario: No service key

- **WHEN** sign-in fails and `.env` has no `SERVICE_ROLE_KEY`
- **THEN** the cleanup check fails and names the account left

### Requirement: The smoke test can require the emailed link

With `--require-email-confirm`, the smoke test SHALL fail when the new account signs in before its emailed confirmation link is opened. CI SHALL pass it, since CI starts the stack with `AUTH_AUTOCONFIRM=false`.

#### Scenario: Confirmation is on

- **WHEN** sign-in is refused until the Mailpit link is opened
- **THEN** the confirmation check passes

#### Scenario: Confirmation is off by mistake

- **WHEN** the new account signs in at once and the flag is set
- **THEN** the confirmation check fails
