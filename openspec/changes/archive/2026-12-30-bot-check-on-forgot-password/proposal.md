## Why

Sign In and Create Account use Turnstile, but Forgot Password did not. A script could send reset emails to any address and use up the server's email limit, which then blocks real sign-ups.

## What Changes

- Forgot Password shows the same Turnstile check as Sign In where Turnstile keys are set, and sends no email without a token made by that form.
- The typed email stays in the field after an error.

## Impact

Website only. With no Turnstile keys nothing changes.
