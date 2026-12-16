# Keep the city out of the school name

## Why

The local model sometimes writes a school's city in the slot for its name.
The extension then typed "Raleigh, NC" as the school on a real application.

## What Changes

- The last step of reading a resume leaves out an organization that only
  repeats the entry's location, for schools, jobs and groups alike.

## Impact

- `backend/app/services/bank_import.py` (`_split_fields`)
- Resumes saved before this keep what they hold until read again or edited
