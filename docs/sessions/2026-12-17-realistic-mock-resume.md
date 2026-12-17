# 2026-12-17: a properly formatted mock resume

Branch `test/realistic-mock-resume`. OpenSpec change `realistic-mock-resume` (not archived).

## What changed

The test applicant Jordan Rivera's resume PDF (`resumePdf` in `extension/test/browser/stack.mjs`) follows the Jake's Resume template: Times fonts, a large bold centered name, one centered contact line (phone | email | LinkedIn | GitHub), bold ruled uppercase headings (Education, Experience, Projects, Technical Skills), bold organization with place on the first line and italic role with dates on the second, bullet (•) lines and labelled skill rows. It fits one Letter page with 0.5 in margins. This fixes the heading that ran onto the link line and the skills line cut off at the right edge.

## Decisions

- Still no browser and no dependency. The PDF is written by hand with the standard Times metrics, so the bytes are the same on each run and `seedApplicant` works before a browser starts.
- The layout throws if a line is too wide or the page overflows, so text is never cut off silently.
- Content matches `PERSON`, `ANSWERS`, `ENTRIES` and `SKILLS`. Projects and the certification are plain made-up content.

## Left

The browser runs (`test:browser`, `test:queue`, `test:e2e`) were not run here. Run `test:e2e` to see the resume parse and the ATS score on the live stack.

## Pick up

Edit the rows passed to `resumePdf` in `seedApplicant`. To see the page, write `seeded.pdf` to a file and open it.
