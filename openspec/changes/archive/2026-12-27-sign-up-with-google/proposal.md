## Why

The provider buttons on /signup said "Continue with Google", the same as on /login, so the page did not say they create an account.

## What Changes

- On /signup the Google, LinkedIn and GitHub buttons say "Sign up with ...". /login keeps "Continue with ...".

## Capabilities

### New Capabilities

### Modified Capabilities
- `account-signup`: the wording of the provider buttons.

## Impact

`frontend/src/components/auth-alternatives.tsx`, /signup and /login.
