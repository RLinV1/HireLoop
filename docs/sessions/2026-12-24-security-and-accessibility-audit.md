# 2026-12-24: security and accessibility audit

Raymond asked for a security audit, a check of the UI's accessibility, and
fixes for what they found.

## What changed

- The website's sign-in and Settings' current-password check go through the
  API, which stops wrong passwords after 5 per email in 15 minutes. Auth itself
  had no limit: 200 in a row were answered on a local stack.
- Pages forbid plugins and a changed base address.
- Dark mode: words in brand, green and red have lighter colours of their own,
  and the fills under white words are darker. `theme-contrast.test.ts`
  measures both themes.
- Search filters have a name, links in a paragraph are underlined, the Swipe
  tab has a main heading, job cards are no longer landmarks, and Skip to
  Content works on a page that is not found.

## Decisions

- One brake for every password check, not a second one in the web server.
  Someone can lock an email by failing on purpose; a password reset or Google
  sign-in still works.
- The tool was axe-core over about 45 pages, dark and light, at 1280, 390 and
  320 px, on a local account with sample data.

## Left

- The resume preview's click areas are the height of the printed line. The
  editor's own fields do the same job at full size.
- The side panel's logo sits outside a landmark, and some table headings are
  empty on a phone, where their column is folded.
- `next dev` answered 404 for pages outside the seeker app on this Windows
  computer (`@modal/[...catchAll]` caught them). A production build was fine.
- Dependabot alerts are off in the repository's settings.
- No screen reader was used, and the extension's panel was not scanned.
- The extension's store description still says you press Submit yourself, but
  Submit for me is on by default.
