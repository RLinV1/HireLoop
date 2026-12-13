# 2026-12-13: WorkIt credit moved out of the README

## What changed

- Raymond asked to take WorkIt out of the README and keep the credit only in
  the most minimal place it has to be.
- `README.md`: the Credits section and the WorkIt line under License are gone.
- `LICENSE` is unchanged. Its second copyright line is WorkIt's, followed by
  the MIT permission text, which is all the MIT license asks for.
- Root `CLAUDE.md`: the rule now says to keep WorkIt's copyright line in
  `LICENSE` and not to add a WorkIt credit to the README, a notices file or
  the web app.

## Decisions

- A `THIRD_PARTY_NOTICES.md` file and a `/licenses` page in the web app were
  tried in this PR and removed at Raymond's ask: `LICENSE` alone meets the
  license.

## Left

- Other docs still name WorkIt without a link (`selfhost/README.md`,
  `selfhost/NO-PHONE-HOME.md`, `docs/architecture.md`, the `/terms` and
  `/privacy` pages). Only `CLAUDE.md` linked WorkIt's repo, and that link is
  gone too.
