# 2026-12-24: job cards, filters and logos

From the user trying the app by hand.

## What changed

- A filter with every option picked narrows nothing, so jobs that don't state it
  are listed. With On-Site, Hybrid and Remote picked that is 5,242 of this stack's 8,748 jobs, all hidden before under the user's
  saved picks. Tried and dropped the same day: every filter keeping unstated
  jobs, with a Strict Filters switch. The user chose strict unless every
  option is picked, no switch.
- Cards and a job's page print "Workplace not listed" and the like in grey.
- Simplify and Jobright are in Job Site; the Source filter is gone.
- Logos: an ICO is cut down to its largest frame and the largest real icon wins.
  Under 40 px the initials show. EA's icon is 16 px art blown up to every size,
  so `_blown_up_from` counts such an icon as the size it was drawn at.
  Icons stored before `SIZED_FROM` that are small are read once more.
- The loading popup's percentage is an estimate from elapsed time: the API
  reports no progress. It slows down and stops at 95.
- Resumes list: no Target Job column. The job stays under the resume's name.
- Extension: a submitted tab alone in its window now closes, and the
  window with it, even as Chrome's only window (the user's call).
- `extension/test/browser/run.mjs` waits for the on-page panel to load.

## Left

- The shaking the user saw is still set aside, cause unknown.
