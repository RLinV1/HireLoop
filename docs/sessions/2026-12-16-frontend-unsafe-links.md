# 2026-12-16: Links and API paths from unchecked values

Raymond: "Keep working on auditing and fixing any problems with hireloop", "Fix or improve anything and open prs".

## What we found

- Apply Now, the Apply menu's posting link, the job page's posting links, Tailor's Open Application button and a named fact's link rendered the API's address without a check. Profile links already used `safeHref`.
- `encodeURIComponent` keeps `.` and `..`, so a server action called with an id of `..` sent the request one level up the API path. Same for the company logo route's domain. `downloadResumeFile` took any `format`.

## What changed

- `externalHref` and `pathSegment` in `lib/path-segment.ts`. `externalHref` doesn't reuse `safeHref`, which needs a dot in the host and so refuses a localhost practice form.
- The five links, `encodeId`, `resumePath`, the logo route and `downloadResumeFile` use them.

## Checked

- `npm test` (366 pass), `tsc --noEmit`, `npm run lint`, Prettier on the changed files.
