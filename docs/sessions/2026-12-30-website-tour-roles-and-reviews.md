# 2026-12-30: website tour, onboarding roles and the reviews region

The weekly website tour failed on `main` (run 52370214724, 2026-12-28) in two
`flows.spec.mjs` tests. Both were the app, not the test.

- `a new student goes through setup with a resume` (line 141): no Accountant,
  Nurse or Teacher tile. `role-options.ts` took roles from `GET /jobs/facets`,
  whose `role` list drops every role with no open posting; the tour's seeded
  postings hold none of those. The onboarding spec says Nurse is shown. The API
  already had `GET /jobs/roles` (every role, counts included, documented as
  what onboarding offers) and nothing called it. Now `getJobRoles()` in
  `jobs/listings.ts` reads it for the Role question, Job Preferences and the
  profile's role names, with the facets' roles as the fallback
  (`offeredRoles` in `popular-roles.ts`, tested). It is not cached like
  `/jobs/facets`; one grouped count per page load of those three pages.
- `the landing page's loop, panels and reviews move` (line 506): the reviews
  `<section>` and its scrolling track were both labelled by the h2, so there
  were two regions named "What people say". The section is now unnamed; the
  track, which takes focus and pauses, is the one region.

Not changed: the Jobs page's Role filter and the phone apps' Swipe filters,
which should list only roles with postings.

Port sync: Android and iPhone read `/jobs/facets` for Swipe's filter only, so
no change; Desktop shows the website.
