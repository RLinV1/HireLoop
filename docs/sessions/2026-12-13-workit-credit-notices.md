# 2026-12-13: WorkIt credit moved out of the README

## What changed

- Raymond asked to take WorkIt out of the README and keep the credit only in
  the most minimal place it has to be (later reversed in part, see below).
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

## Follow-up (same day)

- Raymond asked for a short thank-you to WorkIt back in the README, with no
  link to WorkIt's repo. It is one sentence under License. The root
  `CLAUDE.md` rule now says to keep it.
- Raymond asked for `LICENSE` in the shipped builds that hold WorkIt-derived
  code. Both Docker images do (the api image carries backend, scout and
  scraper; the web image carries frontend), so `selfhost/api.Dockerfile` and
  `selfhost/web.Dockerfile` copy it to `/app/LICENSE`, and their
  `.dockerignore` files let it in. The extension zip is unchanged: the
  extension is original work and already ships its own `LICENSE`.
- Checked by building both images and reading `/app/LICENSE` in each.
