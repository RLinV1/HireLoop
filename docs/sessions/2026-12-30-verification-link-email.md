# The envelope finds a verification link

- **Asked:** some sites (Workday) email a link, not a code. The envelope should show that email and a button that opens the link.
- **Done:** the envelope's check answers a link when no code matched. The panel shows the sender, the link's host and **Open Verification Link**. The automatic wait is unchanged and never gets a link.
- **Decided:** strict rules, so a wrong link is not offered (`docs/email_tracker.md`, "A link instead of a code"). Two different links give none. Several codes still say so and show no link.
- **Not checked:** a real Workday email, and the panel in a real Chrome. The words and path rules come from how such links usually look.
- **Pick up:** if a real email is missed, start at `_verifies` in `backend/app/services/gmail_codes.py`.
