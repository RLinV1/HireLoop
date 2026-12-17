## Why

The made-up applicant's resume PDF in the extension's end-to-end tests was plain lines of text in one font. A real resume has a centered name and contact line, ruled section headings, bold titles with dates lined up on the right, bullets and a Projects section. The tests, the resume parser and the ATS score should see a PDF that looks like what people upload.

## What Changes

- `resumePdf` in `extension/test/browser/stack.mjs` lays out a one-page Letter resume: Times fonts, a centered name and contact line, ruled headings (Education, Technical Skills, Work Experience, Projects, Certifications & Training), bold title and company rows with right-aligned dates, and dashed bullets.
- Text stays real and selectable, in reading order. The PDF is still written by hand with no browser and no new dependency, so each run gives the same bytes.
- The content is Jordan Rivera's and agrees with the saved profile, both jobs, the education and the four skills. Projects and a certification are made up and contradict nothing.
- A line that is too long, or a page that overflows, throws instead of being cut off.

## Impact

Test fixtures only. The file name `Jordan_Rivera_Resume.pdf` and the `seedApplicant` result are unchanged.
