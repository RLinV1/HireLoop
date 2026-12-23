# Removed postings close again

- An unchanged board read marked every posting the board had ever listed as
  seen, gone ones too, so a removed posting often stayed open for good. Every
  read now writes the board's own list, and a posting closes after two reads
  without it.
- A board read only once now supports the postings it lists, so one that moves
  between boards stays open.
- The board fingerprint covers each posting's link, so a changed link is
  imported instead of closing the posting. Every board is imported once more
  after the upgrade. This needed the fix that keeps page facts, now on main.
- The sources upsert is one statement over `unnest` arrays: about 5 ms of
  Python for 4,000 rows, from 1.3 s.
- An independent review ran 6,000 random histories of two boards against a
  model of the rules: `main` left 1,289 gone postings open, this change none.
- On an old install the backlog turns stale at once. If it is over half of the
  published postings, the surge guard refuses to close it. The proposal has a
  read-only query to run first.
- Known limit: a board disabled and enabled again by hand can leave an open
  posting closed until its next changed read.
