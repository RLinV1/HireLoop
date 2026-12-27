## Why

Any password of 8 characters was accepted, "password123" and "12345678" included.

## What Changes

- Sign-up, the reset page and Settings refuse a password that is common or easy to guess, or that is mostly the person's own name or email.
- The check runs inside the API with the `zxcvbn` library. No password leaves the server.
- Passwords already set keep working.

## Impact

- `backend/app/services/password_strength.py`, `POST /auth/signup`, new `POST /auth/password-check`
- `frontend/src/lib/password-check.ts` and the three password forms
