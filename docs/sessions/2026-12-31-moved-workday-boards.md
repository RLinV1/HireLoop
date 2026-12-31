# Workday boards that were "gone" (2026-12-31)

The Scrape jobs run 52826515546 (2026-12-30) called 44 Workday boards "no such board". For each new or repaired board below, robots.txt allows it and its list answered once.

## Never gone: our reader was wrong (10)

Workday's host has a hyphen where the tenant's own name has an underscore. Asked by the right name, all ten answer at their old address: Amerisure (30 jobs), Castleton Commodities (21), CFA Institute (20), Busuu (3), Chegg (15), Enterprise Bank & Trust (67), Magnite (23), FanThreeSixty (2), Sporting Kansas City (19), Sallie Mae (41). C Spire, not in that run's list, answers by its underscore name too (39). The other hyphenated tenants (EPRI, Ribbon, OneSource Virtual, Otsuka, ReCor, PBS, United Therapeutics, Environmental Defense Fund) were not checked.

## Moved inside Workday, same tenant and site (18)

| Board | New | Jobs | Proof it is the company's |
|---|---|---|---|
| CliftonLarsonAllen | `wd115` | 320 | Linked from claconnect.com/en/careers |
| Carnegie Mellon | `wd115` | 246 | Linked from cmu.edu/jobs; a posting names Carnegie Mellon University |
| Comcast | `wd115` | 539 | Linked from jobs.comcast.com; a posting names Comcast |
| Conde Nast | `wd115` | 136 | Linked from condenast.com/careers; a posting names Condé Nast |
| Donaldson | `wd115` | 169 | Linked from donaldson.com's professional careers page; a posting names Donaldson |
| Fragomen | `wd115` | 153 | Linked from fragomen.com/careers |
| University of Kansas Hospital | `wd115` | 1,089 | Linked from jobs.kansashealthsystem.com; a posting names the hospital |
| Professional Case Management | `wd115` | 232 | procasemanagement.com/careers leads to it |
| IDEXX | `wd115` | 212 | A posting on careers.idexx.com applies there; a posting names IDEXX |
| Lilly (`lly`) | `wd115` | 765 | A posting on careers.lilly.com applies there |
| Lilly (`cmp`) | `wd115` | 68 | Named in the same tenant's robots.txt; a posting names a Lilly company |
| Cystic Fibrosis Foundation | `wd504` | 9 | A posting names the foundation. cff.org refused us, so its own page was not read |
| Lithia Motors | `wd504` | 915 | The weakest: same tenant and site names (`lithia`, `LithiaCareers`), and the tenant also has a `Driveway` site, Lithia's other brand. Its postings say "At Lithia & Driveway". No link was seen on Lithia's own page |
| Greenheck | `wd504` | 89 | greenheckgroup.com links to its short address, a DNS alias of `wd504`; a posting names Greenheck |
| Kohl's | `wd504` | 1,170 | Linked from careers.kohls.com; a posting names Kohl's |
| OneDigital | `wd504` | 62 | Linked from onedigital.com/careers; a posting names OneDigital |
| Otis | `wd504` | 1,337 | Linked from otis.com/en/us/careers |
| NXP | `wd116` | 783 | nxp.com links to its short address, a DNS alias of `wd116`; a posting names NXP |

## Moved to another hiring system (3)

| Board | New | Jobs | Proof |
|---|---|---|---|
| King | Phenom, `careers.king.com/us/en` | 2 | King's own careers site |
| Plexus | Eightfold, `plexus/plexus.com` | 367 | Linked from plexus.com/careers |
| Red Bull Advanced Technologies | Oracle, `iagtme.fa.ocs/CX_2` | 35 | redbulladvancedtechnologies.com links to careers.redbullracing.com, which links to it. It lists several Red Bull companies' jobs, so the row is named Red Bull Technology Group, as that site is. All 35 are in the UK |

## Already listed at the new address: old row dropped (3)

- Dell: jobs.dell.com leads to its Oracle site. The listed `iawmqy.fa.ocs/careers` answers with 561 jobs.
- Nio: nio.com links to the listed Lever board (6 jobs).
- National Renewable Energy Laboratory: now the National Laboratory of the Rockies. nlr.gov links to the listed `nrel.wd5/nlr` (78 jobs).

## No new address we may read: rows left as they were (10)

- **Netflix**: now `netflix.wd108/netflix` and explore.jobs.netflix.net. robots.txt forbids us on both.
- **Insmed**: now `insmed.wd504/external`, linked from its site. robots.txt forbids it.
- **Gap Inc. (`gapconfidential`)**: not on `wd115` or `wd504`. Gap's robots.txt on `wd1` no longer names it.
- **Legrand (`milestone`)**: not on `wd115` or `wd504`. Legrand's own Oracle board is already listed.
- **Fabletics, Savage X Fenty, LendingClub, Montrose, Orion Steel**: not on `wd115`, `wd504` or `wd108`, and no careers page of theirs that we could read names a board.
- **Ryan (`students-graduates`)**: not on `wd115`, `wd504` or `wd108`. Ryan's main board is still listed.

## Decisions

- A dead row with no new address stays: it rests by itself and comes back if the board does.
- King is read from its own site, not from `xboxgaming.wd1`, where its postings apply: that one kept refusing us.

## Left

- Workday is moving tenants, so more old addresses will die. `scraper/docs/workday.md` ("A board that is gone has usually moved") has the steps.
- Gap's main board (`gapinc.wd1/gapinc`) is now forbidden by its robots.txt, so the scraper skips it.
- Workday refused many of these requests. Each was asked again later, never around the check.
- The new Workday boards were read one page deep, not through the whole window, and not from the live site's server.
