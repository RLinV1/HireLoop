## Why

Raymond wants the demo video off the home page, on its own page reached from
a dedicated "See HireLoop work" link at the very bottom of the footer, with
an honest list of which job sites the extension fills.

## What Changes

- New page `/demo` ("See HireLoop work"): the narrated demo video, then
  "Which job sites it works on": Greenhouse and Ashby checked on live
  postings, Workday partly, Lever, SmartRecruiters, iCIMS and Taleo on
  practice pages only, a company's own form best effort.
- The home page no longer shows the video.
- The footer's bottom row gets a dedicated "See HireLoop work" link to
  `/demo`.

## Impact

- `frontend/src/app/(landing)/demo/page.tsx`, `demo-video.tsx`, `page.tsx`,
  `footer.tsx`; `frontend/docs/demo-video.md`.
