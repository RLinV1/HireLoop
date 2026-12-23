# Close removed postings on unchanged boards

## Why

A read of a board whose kept postings had not changed marked every posting the board
had ever listed as seen, gone ones too. A read without a posting is "changed" and the
next one is usually "unchanged", so a removed posting stayed open unless two changed
reads came in a row.

## What Changes

- An unchanged read marks as seen only the postings the board listed at its last read.

## An existing install

- Nothing closes all at once. A posting already marked wrongly looks seen, so it stays
  marked until its board next reads "changed"; the read after that closes it.
- A board's kept postings change at the latest when one leaves the two-week window, so
  dated boards let go of them over about two weeks, spread across cycles.
- **Not cleaned up:** a board with no kept posting left (its only one removed) reads the
  same empty list from then on, so its wrongly marked posting stays open until the board
  lists a kept posting again. So does one beside a posting with no date.
- The surge guard refuses a cycle that would close more than half the published scraped
  postings (over 20). A refused set stays stale and is counted again every cycle, so it
  keeps refusing until new postings bring the share down. Board closures have no
  override. The drain above is spread out, so this is not expected.

## What remains

A posting the title or date rules do not keep does not change the fingerprint, so if it
leaves a board whose kept postings stay the same, it is marked until they change.

## Impact

`backend/app/scraper/closures.py`.
