## Why

Google sign-in went live on 2026-12-27. Three things were missing: Settings said "Not set" after a Google user set a password, connecting a Google account with another email was refused, and the extension had no Google button.

## What Changes

- Setting a password notes it on the account, so Settings shows "Set" and asks for the current password before a change.
- The stack's auth service lets a signed-in person connect another sign-in method.
- The extension shows Continue with Google where the server has it. It opens the website, as Sign In on the Website does.

## Impact

- `frontend/src/lib/has-password.ts`, `session.ts`, `account-actions.ts`, New Password; `GET /autofill/config`; `selfhost/docker-compose.yml`; the extension's popup. No migration.
