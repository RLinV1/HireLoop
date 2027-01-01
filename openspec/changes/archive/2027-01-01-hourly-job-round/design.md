# Design

## Measured (2027-01-01)

Read from a home computer with the scraper's own pacing and no database. Boards were picked from that day's job postings snapshot, so the counts come from a holiday week; a busy week has more.

| Part | Boards | Requests | Time |
| --- | --- | --- | --- |
| Public lists, with Jobright's last 6 hours | n/a | 177 | 45 s |
| Busy boards on systems with no time cap | 131 | 1,211 | 368 s, one hiring system after another |
| of which SuccessFactors | 45 | 1,074 | 234 s |
| Busy Oracle and BrassRing boards | 46 | 363 | 253 s |
| Busy Workday boards, asked once | 36 | 375 | 259 s: 11 read, 24 refused, 1 closed to bots |

Together about 2,100 requests and 15 minutes. Workday may take up to 12 minutes (`budget_s`), so 23 at most. The snapshot reaches only part of Workday, and its 36 busy boards were all early in the alphabet, so a stack that has read more of Workday has more of them.

Three days picks 213 boards, 7 days 298 and 14 days 608, of 5,434.

## Decisions

- **Lists, then quick boards, then slow ones** (Raymond's call, 2027-01-01: people want to be the first to apply). The writer commits a batch every 50 boards or 60 seconds, so quick boards' jobs show while the slow ones are still being read.
- **The lists are read once and applied twice**: before the boards, so their jobs show at once, and after them, so a job both hold shows once.
- **Only new postings are imported** (Raymond's call, 2027-01-01). Stored ones are updated, and closed ones reopened, by the full round.
- **Only the full round closes board jobs** (Raymond's call, 2027-01-01). The small round writes no read state on a board: not `last_read_at`, `prior_read_at`, `missing_at`, `consecutive_failures`, `rest_until`, nor any fingerprint column. Each has a failure it prevents:
  - Read times: a job closes when it was last seen before `prior_read_at`. Hourly reads that moved it would close a job after one hour of an outage, not three.
  - `missing_at`: a second "no such board" counts as a complete read with nothing open.
  - Failures: three in a row rest a board for 6 hours, so an outage of three hours would skip the next full rounds.
  - Fingerprint: an unchanged read doubles the rest up to a day, and a changed one ends it, which would bring the next closing read forward.
- **It does write sightings** (`job_sources.last_seen_at`). A sighting can only keep a job open.
- **A fingerprint rest does not stop the small round; a failure rest does.** A board that got a job yesterday would otherwise rest through the hours that matter.
- **Quiet boards never join**, so the stagger over `RUN_EVERY` is untouched. The full round still starts three hours after the last full one ended.
- **No description pages.** Descriptions give up after three tries; hourly tries would use them up within one outage. The next full round fills them in.
- **Refused boards get one second try, with no pause** (Raymond's call, 2027-01-01). Workday's refusals are random and come in spells (`scraper/docs/workday.md`), and one pass used 4 of its 12 minutes. The full round's three pauses of 3 minutes buy little when the next try is an hour away.
- **The admin message is worked out from the task log.** A board the small round could not read gets a failed row whose error starts `hourly round: `. The message counts boards whose newest row is one, so it clears itself, and it needs no migration.
- **Same lease.** A small round that finds it taken leaves the boards for the next hour.
- **On or off, not a number of hours.** A tiny number would hammer the boards.
