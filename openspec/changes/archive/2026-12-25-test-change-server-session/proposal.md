## Why

Only the stand-in server checked that Change Server asks the website to sign out. Nothing checked that Supabase then refuses the old session (#356).

## What Changes

- A test against the Compose stack: sign in, pick Change Server, then use the old refresh token.

## Impact

- `desktop/e2e/stack.spec.ts` only. The app does not change.
