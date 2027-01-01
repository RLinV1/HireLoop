# 2027-01-01: Eightfold, Breezy, Cornerstone and Avature verdicts

- **#727, Qualcomm and Microsoft (Eightfold): rejected for their terms.** Qualcomm's terms of use bar extracting its platform's information and mirroring it to another server; Microsoft's allow its sites' information for personal, non-commercial use only. Both are `rejected` in `scraper/discovery-review.json`. Their robots.txt could not be read from the cloud workspace.
- **#724, Breezy: no reader.** Its terms forbid access "by any means other than our publicly supported interfaces (for example, "scraping")", and Breezy documents no `/json` list (only the career portal, an embed widget and a keyed API).
- **#726, Cornerstone and Avature: not built, issue left open.** Cornerstone's own terms cover only its corporate site; a `csod.com` careers site runs on its customer's terms, and no token-free list address could be confirmed from here. Avature sites are per company, on each company's terms.

**Decided:** a system is read only when its terms and robots.txt both allow it. For a new source, terms that allow only personal, non-commercial use were not taken as allowing a job feed. Whether the same wording should retire boards already kept is Raymond's call (`2027-01-01-successfactors-terms.md`).

**Left:** #726 needs a live read of a Cornerstone careers site (does any list address answer without a token?) and each candidate company's terms. Details: `scraper/docs/coverage.md`, "Followed up 2027-01-01".
