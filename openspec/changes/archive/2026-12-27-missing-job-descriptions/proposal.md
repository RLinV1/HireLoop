## Why

About 1,000 open jobs on the live site had no description, though the employer publishes one. SuccessFactors pages gained a language attribute our exact match missed, some JazzHR pages carry no job data block, and jobs matched to an employer's posting through Jobright were never read. Nothing in the log said so.

## What Changes

- SuccessFactors and JazzHR descriptions are read from pages in either shape.
- A job whose board sends descriptions with its list gets its own from that list, whatever its title.
- Each round logs how many pages of a hiring system gave no description.
- A migration marks recent open jobs without a description to be read once more.

## Impact

- `scraper/workit_scraper/providers/`, `backend/app/scraper/descriptions.py`
- Migration `b3e7d1f4a926` (data only)
