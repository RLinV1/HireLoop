## Why

Some PDFs put two spaces between all words. The resume parser takes a double space as a column gap, so "B.S. in Computer  Science" was saved as the major "Computer", and the extension then had no such major to pick on an application.

## What Changes

- When more than half of a resume's word gaps are two spaces or more, the parser shortens every gap by one space before it reads the text. Wider gaps still split columns.

## Impact

`backend/app/utils/resume_parser.py`. Other resumes read as before. Entries already saved are not changed: the user edits them or uploads the resume again.
