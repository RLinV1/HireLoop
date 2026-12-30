# Give the cover letter a finished page

## Why

A rendered letter had half-inch margins, a name no larger than its text and a raw `https://` address, and all its text sat at the top of the page.

## What Changes

- The PDF has 1 inch margins. A letter that would run onto a second page tries 0.75 and then 0.5 inch.
- The applicant's name leads the page in bold, in the PDF and the Word file, when the letter has HireLoop's header.
- The header prints a link without `https://`.

## Impact

- `backend/app/services/cover_letters.py`. Letters already saved keep their text and get the new page.
