# A GPA the PDF draws with a gap is read whole

## Why

Some Word PDFs set the parts of a GPA slightly apart. "GPA: 3.45/4.00" was read as "3. 45/4.00", so onboarding's resume step showed 3.0 with no scale. The AI reading could lose the GPA too, because it checks each GPA against the same text.

## What Changes

- A small gap after a decimal point or beside a slash inside a number is no longer turned into a space.

## Impact

- `backend/app/services/pdf_spaces.py`
- Resumes already saved keep the GPA they were read with. Uploading the file again, or editing the entry, corrects it.
