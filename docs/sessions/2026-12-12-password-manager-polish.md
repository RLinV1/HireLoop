# 2026-12-12: Password Manager polish

## What changed

- Raymond: "the password manager seems lackluster why is not adding new
  password a modal and also add a search feature", and "the separation
  between passwords is not noticeable".
- `/passwords` is rebuilt in `frontend/src/app/(seeker)/passwords/`
  (`password-manager.tsx`, `filter.ts` + test). The old
  `auto-apply/info/site-accounts.tsx` is gone.
- Add Password and Edit open one dialog. Edit can change name, email and
  password (blank keeps it) through the existing `PATCH /site-accounts/{id}`
  (`editSiteAccount`, which replaces `saveSitePassword`).
- Search by name, site or email. One card per sign-in with icon, Copy email,
  Show/Copy password, Edit, Remove (asks first), last filled and last shown.
- Header card with count and Add Password; empty state; top bar title.
- OpenSpec: new `password-manager` capability.

## Decisions

- No API change: the PATCH already took label and login.
- Edit can't change the site: a sign-in for another site is a new row
  (the API's uniqueness is per site and login).
- Site icons reuse the stack's company logo cache by registered domain. It
  answers only for domains a posting names, so hiring-system hosts mostly
  show initials. Good enough; a per-site icon fetch would be a new outbound
  call (needs an off switch and NO-PHONE-HOME).

## Left

- Not tried against a running stack; screenshots used fixture data with the
  session and list stubbed locally (not committed).
- Icons for Workday/iCIMS tenants: could map the tenant name to a company
  posting's domain.

## Pick up

`cd frontend && npm run typecheck && node --experimental-strip-types --test "src/app/(seeker)/passwords/filter.test.ts"`
