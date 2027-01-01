# A small job round every hour (2027-01-01)

- Raymond asked whether the scraper should run every hour: people want to be the first to apply. A full hourly round is a poor trade (20 to 29 minutes, most boards unchanged), so a small one runs between the full rounds.
- His calls: public lists first, then quick boards, the slow systems and Workday last; skip jobs HireLoop already has; one admin message that says what failed; company board jobs close only in the full round.
- Measured from a home computer: lists 177 requests in 45 seconds; 131 busy boards on quick systems 1,211 requests in about 6 minutes, 1,074 of them SuccessFactors. The 46 on Oracle and BrassRing took 363 requests and about 4 minutes. The 36 on Workday took 375 requests and about 4 minutes: 11 loaded, 24 refused, 1 is closed to bots. Refused boards now get a second try at the end of the round, which was not measured.
- The small round writes none of a board's read times, failures or rests. Otherwise an outage of an hour would count as two reads and close open jobs, and three failures would rest the board through the next full rounds.
- Set aside: a Refresh button any user can press for everyone. With an hourly round it gains under an hour. It could later start this same round early.
- Left: see how long a small round takes on the live site, where Workday refuses more. The `jobs` log prints each round's summary.
