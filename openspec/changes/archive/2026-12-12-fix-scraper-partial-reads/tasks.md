## 1. Partial reads

- [x] 1.1 SuccessFactors: bound the overrun allowance to about 1 in 500 (at least 1) and reject no rows under a count
- [x] 1.2 Eightfold: a later page's 404 or malformed `data` is `Incomplete`
- [x] 1.3 SmartRecruiters: a later page's 404 is `Incomplete`; keep the first page's count; 0 postings under a count is `Incomplete`
- [x] 1.4 Tests: 25 of 938, no rows under a count, a count one over, an empty site, a later page's 404 or bad answer

## 2. Pacing

- [x] 2.1 Read `Crawl-delay` as seconds, fractions kept, for the group that names our agent
- [x] 2.2 Tests: "1.5", our group over `*`, another agent's group, a whole number, a non-number

## 3. Postings

- [x] 3.1 Eightfold: add `domain=` only when missing, after `&` when a query exists
- [x] 3.2 JazzHR: cut the location window at the next posting's link
- [x] 3.3 `pick`: leave out postings with no apply URL
- [x] 3.4 Tests for each

## 4. Docs

- [x] 4.1 `scraper/CLAUDE.md` and `scraper/docs/providers.md`
- [x] 4.2 Session note
