# A board read keeps what a posting's own page gave

- Many hiring systems give only a title and a place in their list; the rest
  comes from each posting's page. Every time a board's list changed, the import
  wrote the list's blanks over the stored description, pay, visa answer, job
  type and level, and the page was never read again.
- A listing with no description now keeps the stored facts, date and places. A
  listing that brings one replaces them, so a fact the employer removed goes.
- A posting's page fills its date and place only where the list gave none.
  Before, a posting from 2023 could show for two weeks from its import.
- Migration `b6e1f0a39c52` marks published postings from the last two weeks
  that lost their description to be read once more, at most 500 a cycle.
  Pages are read newest posting first.
- A list location such as "In-Office" or "Hybrid" is now a work style, not a
  place. A date after now counts as no date.
- Known limit: a posting already stored with "In-Office" as its place keeps it.
- Decided: `PAGE_VERSION` stays as it is. Raising it would read every stored
  page again for little gain.
- Known limit: if a system that sends descriptions in its list drops one, the
  old text stays.
