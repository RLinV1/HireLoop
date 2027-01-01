## Why

Three scraper issues asked whether a hiring system can be read: Qualcomm's and Microsoft's Eightfold lists (#727), Breezy's `/json` list (#724), and Cornerstone and Avature careers sites (#726). Each needs terms that allow it as well as robots.txt.

## What Changes

- Qualcomm and Microsoft are not added: their terms do not allow a job feed. Both are `rejected` in `discovery-review.json` with the reason.
- No Breezy reader: Breezy's terms forbid access other than its publicly supported interfaces, and it documents no `/json` list.
- Cornerstone and Avature: what was found is recorded; no reader, since no token-free list could be confirmed and each company's terms differ.
- `scraper/docs/coverage.md` and `scraper/docs/providers.md` record the verdicts.

Pull request: `docs(scraper): record Eightfold, Breezy, Cornerstone and Avature verdicts`.

## Impact

Docs and review data only: no code, no migration, no board added or removed. No spec change.
