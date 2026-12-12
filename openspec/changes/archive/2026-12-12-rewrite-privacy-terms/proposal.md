## Why

The Privacy and Terms pages were short generic notices left from the move off
WorkIt. They did not say what HireLoop actually stores, how secrets are
encrypted, what the server contacts, how the AI and the extension behave, or
that HireLoop is free MIT software with no company or hosted service behind
it. The footer also said "All rights reserved", which contradicts the MIT
license.

## What Changes

- `/privacy` becomes the Privacy Policy: what is stored and where, how Gmail,
  job-site passwords and the Claude token are protected, who can see data,
  local Ollama and the user's own Claude over MCP, Gmail notifications, the
  extension (never presses Submit or Create Account), every outbound
  connection and its off switch (pointing at `selfhost/NO-PHONE-HOME.md`),
  and the user's choices.
- `/terms` becomes the Terms of Service: the MIT license and WorkIt credit,
  acceptable use, the user's responsibility for what the extension fills,
  AI output, other services' terms, duties of an operator who serves others,
  no warranty.
- Page titles match the footer links ("Privacy Policy", "Terms of Service").
  The last-updated date moves to 2026-12-12.
- The footer reads "HireLoop contributors. Open source under the MIT license."

## Capabilities

None: wording of static pages only (`skip_specs: true`).

## Impact

`frontend/src/app/(landing)/privacy/page.tsx`, `terms/page.tsx`,
`legal-page.tsx`, `footer.tsx`. No API, schema or behavior change.
