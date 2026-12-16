# 2026-12-15: The city stays out of the school name

## What changed

- `_split_fields` in `backend/app/services/bank_import.py` leaves out an
  organization that only repeats the location.

## How it was found

- A test fill on a real Ashby form typed "Raleigh, NC" as the school.
  `qwen3.5:4b` had read the city into the organization, twice in three reads.

## Left

- The same model once merged two jobs into one and kept dates as bullets.
  That is not fixed here.
