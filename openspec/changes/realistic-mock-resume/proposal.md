## Why

The made-up applicant's resume PDF in the extension's end-to-end tests was plain lines of text in one font. The layout follows the well-known Jake's Resume template (the one-page LaTeX resume): a centered name, one contact line, ruled uppercase headings, bold organization and italic role rows with place and dates lined up on the right, bullets and a Projects section. The tests, the resume parser and the ATS score should see a PDF that looks like what people upload.

## What Changes

- `resumePdf` in `extension/test/browser/stack.mjs` lays out a one-page Letter resume with 0.5 in margins in Jake's Resume layout: Times fonts, a large bold centered name, one centered contact line (phone | email | LinkedIn | GitHub), bold ruled uppercase headings in the order Education, Experience, Projects, Technical Skills, entries with the bold organization and place on the first line and the italic role and dates on the second, bullet (•) lines, and labelled skill rows (Languages, Frameworks, Developer Tools, Libraries).
- Text stays real and selectable, in reading order. The PDF is still written by hand with no browser and no new dependency, so each run gives the same bytes.
- The content is Jordan Rivera's and agrees with the saved profile, both jobs, the education and the four skills. Projects and a certification are made up and contradict nothing.
- The heading no longer runs onto the link line and the skills are no longer cut off at the right edge. A line that is too long, or a page that overflows, throws instead of being cut off.

## Impact

Test fixtures only. The file name `Jordan_Rivera_Resume.pdf` and the `seedApplicant` result are unchanged.
