# 2026-12-17: hide sign-in buttons that cannot work

Branch `fix/hide-unavailable-sign-in`. OpenSpec change `hide-unavailable-sign-in` (not archived).

## What changed

A self-hosted stack has Google off and no LinkedIn, yet login, sign-up, the marketing pages and Settings drew both buttons. Pressing one failed with "provider is not enabled".

- `lib/sign-in-providers.ts` (pure, tested) maps Auth's `/auth/v1/settings` to `{google, linkedin_oidc}`. `lib/sign-in-providers-server.ts` reads it (2 s limit, 60 s cache, 10 s for a failure). Google is also on when HireLoop's own callback is set up.
- `/login`, `/signup`: only working buttons; with none, only the email form, no divider.
- Marketing pages are prerendered, so `ProviderGate` asks `GET /api/sign-in-providers` after load and removes a button the server says is off.
- Settings > Security: a provider row only when it can work or is connected.
- The `/login` failure message names only the providers shown.

## Decisions

- Unreadable settings show both buttons. The live site must not lose its buttons to one failed request; the cost is a dead button on a stack whose Auth is down, where sign-in is down anyway.
- Marketing buttons stay until the answer says no, so a self-hosted visitor may see them for a moment. Making those pages dynamic was the other choice and would give up their prerendering (KAN-368).

## Left

- With both buttons gone, a marketing hero still says "Or sign up with email" under no buttons.
- LinkedIn is not added to Compose (out of scope).
