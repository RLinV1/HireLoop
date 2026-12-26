## Why

The waitlist popup was tall and narrow, and the Cloudflare check in it, on sign-in and on sign-up was a black box on a light page. Cloudflare draws it for the computer's dark setting unless told otherwise.

## What Changes

- The check takes the page's look and the form's width everywhere.
- The waitlist popup is wider and shorter: a smaller reason box, the account link beside the button, and the check shown only when there is something to press.

## Impact

`components/turnstile.tsx`, `(landing)/waitlist-button.tsx`, `docs/auth.md`. The server's check is unchanged.
