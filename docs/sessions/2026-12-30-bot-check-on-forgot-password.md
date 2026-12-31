# 2026-12-30: a bot check on Forgot Password

What changed (issue 582): Forgot Password uses the same Turnstile check as Sign In. The server half moved from `login/actions.ts` to `frontend/src/lib/verify-turnstile.ts`, and takes the form's action name.

Decisions: a separate `reset` action, so a token from Sign In can't be spent on reset emails.

Left: not tried against Cloudflare. Its test keys carry no action or hostname, so they fail here by design. Try Forgot Password once on the live site after the deploy.
