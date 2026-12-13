# 2026-12-13: WorkIt credit moved out of the README

## What changed

- Raymond asked to take WorkIt out of the README and keep the credit in a
  separate file and somewhere in the app.
- `README.md`: the Credits section and the WorkIt line under License are gone.
- `THIRD_PARTY_NOTICES.md` (new, repo root): WorkIt's copyright line and the
  full MIT text.
- `/licenses` (new page, `frontend/src/app/(landing)/licenses/page.tsx`): the
  same notice in the web app, linked as "Open Source Licenses" in the footer's
  Legal column. Added to the proxy's list of static marketing pages.
- `LICENSE` is unchanged and still carries WorkIt's copyright line.
- Root `CLAUDE.md`: the rule now says to keep the notice in `LICENSE`,
  `THIRD_PARTY_NOTICES.md` and `/licenses`, and not to name or link WorkIt in
  the README.
- `LEGAL_UPDATED` bumped to 2026-12-13, since `/licenses` shares the legal
  page shell.

## Left

- Other docs still name WorkIt without a link (`selfhost/README.md`,
  `selfhost/NO-PHONE-HOME.md`, `docs/architecture.md`, the `/terms` and
  `/privacy` pages). Only `CLAUDE.md` linked WorkIt's repo, and that link is
  gone too.
