# 2026-12-12: Privacy Policy and Terms rewritten for HireLoop

## What changed

- Raymond asked for the Privacy Policy and Terms to fit HireLoop. His local
  copy had no edits to them, so both were rewritten from the generic notices.
- `/privacy`: what is stored and where (the stack's own Supabase), how Gmail
  sign-ins, job-site passwords and the Claude token are protected, AI (local
  Ollama, the user's own Claude over MCP), Gmail notifications, the
  extension, every outbound connection and its off switch, user choices.
- `/terms`: MIT license and WorkIt credit, use rules, the user owns every
  submit (the extension never presses Submit or Create Account), AI output
  can be wrong, other services' terms, duties of an operator serving others,
  no warranty.
- Page titles now match the footer ("Privacy Policy", "Terms of Service").
  The footer's "All rights reserved" became the MIT line.
- Rule added to `frontend/CLAUDE.md` (Conventions): keep the policy in step
  with `selfhost/NO-PHONE-HOME.md` and bump `LEGAL_UPDATED`.

## Decisions

- Keep the "operator" framing: whoever runs the server owns the data duties.
  There is no HireLoop company to name as data controller.
- No contact address: each operator adds their own.
- The outbound list is summarized for people, with a pointer to
  `NO-PHONE-HOME.md` for the full table, so the page does not go stale on
  every setting.

## Left

- Inherited landing copy elsewhere may still carry upstream wording
  (`frontend/CLAUDE.md`, Still open).
