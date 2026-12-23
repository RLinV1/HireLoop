# Workday boards are read through the two-week window

- The 2026-12-21 scrape read none of about 1,650 Workday boards: one refusal
  held the whole host, and the hold doubled each time. Refusals there are
  random, so a refused request is now asked again after a short wait, and a
  board still refused is left for the next run.
- A board is read only until two pages in a row are older than two weeks.
- Because a read stops there, a posting that is older than the window, or has
  no date, never closes as gone. One removed after it leaves the window stays
  open in the tracker. That is the known cost.
- The API's worker reads one hiring system at a time, Workday last, so
  Workday's time limit does not cut the others short.
- Measured live on 60 boards with a cap of 300 requests: 56% refused, 21
  boards read. Estimate: 100 to 160 boards in a 12-minute run, so a full round
  takes days.
- Left: a removed posting on a board whose list did not change is not closed.
  That bug is older and has its own change, `close-removed-postings`.
