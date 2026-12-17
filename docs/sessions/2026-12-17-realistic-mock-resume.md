# 2026-12-17: a properly formatted mock resume

Branch `test/realistic-mock-resume`. OpenSpec change `realistic-mock-resume` (not archived).

## What changed

The test applicant Jordan Rivera's resume PDF (`resumePdf` in `extension/test/browser/stack.mjs`) now reads like a real one: Times fonts, a centered name and contact line, ruled section headings, bold company and title rows with dates right-aligned, dashed bullets, and a Projects section. It fits one Letter page.

## Decisions

- Still no browser and no dependency. The PDF is written by hand with the standard Times metrics, so the bytes are the same on each run and `seedApplicant` works before a browser starts.
- The layout throws if a line is too wide or the page overflows, so text is never cut off silently.
- Content matches `PERSON`, `ANSWERS`, `ENTRIES` and `SKILLS`. Projects and the certification are plain made-up content.

## Left

The browser runs (`test:browser`, `test:queue`, `test:e2e`) were not run here. Run `test:e2e` to see the resume parse and the ATS score on the live stack.

## Pick up

Edit the rows passed to `resumePdf` in `seedApplicant`. To see the page, write `seeded.pdf` to a file and open it.
