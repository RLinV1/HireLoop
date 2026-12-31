# 2026-12-31: Job board catalog clean-up

- Retired ten boards: a sales demo on Lever (`lever/salesdemo-jr`, still live with 21 postings) and nine that answered "no such board" when read again. Symbotic and Walmart keep their `wd504` boards, which are live.
- Corrected twelve company names, among them Cyvl, Embedding VC, MORSE Corp, MAP, CSAA Insurance Group, Clearwater Analytics, Clario and Aliaxis. Fox Factory was "FOX", the same name as Fox Corporation's own board, so the two were mixed too.
- Different companies counted as one: Boyd, Ontic, Roadrunner, Brunswick, Andersen and Brain. `_WHOLE` in `same_job.py` keeps the legal word where only it parts two companies. Where the names are the same, one row got its longer name (Ontic Technologies, Roadrunner Freight, Figure Lending) and a website pair. Boyd Group's jobs now have the key `boyd group`, not `boyd`: a new pair for one of its brands must point there.
- Deleting a row did nothing on a stack that had already stored the board: `sync_catalog_diff` returned every stored board. It now turns `enabled` off for a board the catalog dropped (and on again if it returns), so App health and closing stop counting it too. A board switched off by hand in the database is switched on again while the catalog names it. A renamed board forgets its fingerprint, so stored jobs get the new name.

Limits: Workday refused every read of `foxfactory.wd1/fox`, `boydgroup.wd1/boydcareers` and Walmart's `wd504` second site that day. Fox Factory's name comes from the board's address and its own postings found by web search. Clario's board had no recent jobs. A retired board's stored jobs stay until they pass two weeks.

Later that day Raymond had `greenhouse/agency` retired too (Meridial, AI training gigs shown as Invisible Technologies, 817 postings): HireLoop's main goal is full-time jobs and internships, not gig work. The README and `scraper/CLAUDE.md` now say so. `greenhouse/prolificacademicltd` (Prolific) was the same kind of board, 4,310 postings, almost all paid studies and AI training tasks, so Raymond had it retired too. The public lists can still name a few such jobs; nothing filters those.

Left: read the boards whose address says private, confidential, internal, referral or test, then ask Raymond which to retire.
