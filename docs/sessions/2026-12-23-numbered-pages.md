# 2026-12-23: numbered pages on Companies

- Raymond wanted page numbers like a search engine instead of "Previous Page 2 of 35 Next", with a way to jump to the last page.
- `pageNumbers` (`frontend/src/lib/companies.ts`) picks the numbers: the first, the last and those around the open page, with a gap between. `PageLinks` draws them as plain links, so each page has its own address.
