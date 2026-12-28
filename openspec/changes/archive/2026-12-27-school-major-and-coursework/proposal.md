# The whole major and the coursework beside a GPA are read

## Why

Some Word PDFs leave a wide gap beside "&" or "and". The parser took that gap for a column break, so a major with two parts lost the second one. Coursework written after the GPA on the same line was not read at all.

## What Changes

- In a school's entry, a gap beside "&", "and", "of" or "in" no longer ends the major.
- "Relevant Coursework:", "Coursework:" and "Courses:" are read after a "|", a ";" or a gap, as well as at a line's start.

## Impact

- `backend/app/utils/resume_parser.py`
- Resumes already saved keep what they were read with until they are uploaded again or edited.
