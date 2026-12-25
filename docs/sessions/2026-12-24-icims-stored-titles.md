# iCIMS stored titles (issue 336)

## Changed
- Migration `e5c1a9b47d20`: recent open iCIMS postings with a lowercase title are marked to be read again.
- Role tags follow the page's title, in the page read and in the board import.
- A page read with no description leaves a described posting as it was.

## Decisions
- No `PAGE_VERSION` bump: it would re-read every system's pages.
- Rows that already had a real title but slug-based tags are re-tagged by the next import of their board, not by the migration.

## Left
- The migration was checked offline only; the `migrate` service applies it on `up -d`.
- Database tests run on GitHub.
