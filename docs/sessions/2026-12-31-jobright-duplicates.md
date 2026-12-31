# Jobright's copies of jobs Simplify has

- **Asked:** Loop's job was in the Tracker twice, from Simplify and from Jobright. No duplicates, and no jobright.ai page first.
- **Causes and fixes:** `openspec/changes/archive/2026-12-31-merge-jobright-duplicates/proposal.md`.
- **Reading Jobright's page for the link does not work.** Raymond asked for it. The page answers an ordinary request (robots.txt allows `/jobs/*`, but not ClaudeBot's, and not `/api/`), and its data has no employer link; "Original Job Post" shows only when signed in. Older notes blamed a bot check.
- **Measured:** 209 of 13,498 recent Jobright jobs match another list's job, up from 160. The near misses left were read: most are other jobs (8 months and 4 months, 2027 and 2028).
- **Every link was then checked** (28,320 postings). `posting_key` guessed the posting number from the last long number, which on ADP is the company's id, so 153 real jobs were hidden (119 ADP, 30 Workday, 4 Taleo) and 361 repeated links were missed. It now reads each hiring system's own number, and Simplify is compared with itself too.
- **Job boards checked:** 5,351 rows, no repeated row; 60 suspicious ones read live. Two Loops are told apart here.
- **Two applications become one:** Raymond asked for it after both Loop copies stayed under Applied. `join_copies` moves everyone to the employer's copy. Where both hold sent answers, one set is dropped.
- **Next, its own change:** remove the sales demo `lever/salesdemo-jr` and the dead boards, rename wrong ones (`ashby/embedding-vc` is Embedding VC, not Creatify; `ashby/cyvl`, `greenhouse/morsecorpcoop`, `greenhouse/map`, `workday/aaaie.wd1/csaacareers`), and tell more shared names apart (Figure, Boyd, Ontic, FOX, RoadRunner).
- **Kept apart on purpose:** the same title and city with two posting numbers on one site. They can be two openings.
- **Left:** about 10,000 recent Jobright jobs are at companies with no known board and on no other list, so they still open jobright.ai. A job a person added by link is never joined with a list's copy.
