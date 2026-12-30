# 2026-12-28: Real forms tested, Oracle fixed, home city and county

## What changed

- Filled real postings on eight hiring systems with a made-up applicant
  (`extension/test/browser/live-forms.mjs`; `OPEN="Apply for This Job"`
  presses a button first, for BambooHR). Nothing was submitted.
- Oracle: Escape on a closed list cleared the picked answer. Fixed, with
  tests that fill whole addresses in 20 places on a copy of Oracle's lists.
- My Profile's Address answers: City and County, in the answers' JSON, so no
  migration.
- Workday: closest skill, 30 skills, next step after a page load, the "read
  and accept" box. "Company - Role" titles are split.
- The hiring systems list is on the home page and off `/demo`.

## Decisions (Raymond)

- Skills take the next closest match, marked to check.
- The saved City comes first; an empty one uses the location's city.
- The site list belongs on the home page.

## Left

- Oracle's real site with this fix, and Rippling, SmartRecruiters, iCIMS and
  Taleo by hand. Move each on the home page and in `extension/README.md`
  once it works.
- Raymond's call: keep giving sites' importers the resume, and let saved
  answers replace what they guess (`siteAnswer` in `fill.js`), on every hiring
  system, with a switch in the panel's Settings, on by default. Not replaced: what the applicant typed, job and school entries, and
  drawn lists other than Oracle's address ones. A guess that lands more than
  about 2 seconds after the fill needs Fill again.
- The state still comes from the profile's location.

## Later the same day

Raymond asked for the home page's hiring systems section to sit directly above
the reviews and be compact, so it is now one row of small chips.
