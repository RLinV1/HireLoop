# 2026-12-16: Auto Apply opens a queued job on its form page

Branch `fix/auto-apply-opens-form`.

## What changed

- A queued job opened on its posting address. On Lever, Ashby, Rippling,
  Workable, Oracle and iCIMS that page only describes the job; the form is
  on the next page. The tab had nothing to fill.
- `formUrl` in `extension/src/queue.js` now goes straight to the form page:
  Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable
  `/apply/`, Oracle `/apply/email`, and iCIMS `/login` in place of the last
  `/job`.
- It only rewrites a hiring system's own host with a posting-shaped path
  (a list `FORM_PAGES`). An address that already is the form, a company's
  own page, and a host that only looks like a hiring system open as given.
  A query string stays.

## Decisions

- The rewrite is in the extension, not the server, so the stored job
  address stays the posting people can read.
- A new hiring system is one more line in `FORM_PAGES` and one line in the
  test.

## Left

- The pages and addresses came from real postings. Other hiring systems
  that keep their form on a separate page are not in the list.

## Pick up

`npm test` and `npm run lint` in `extension/`. The test is
`formUrl: a posting whose form is one page further opens on the form` in
`extension/test/queue.test.js`.
