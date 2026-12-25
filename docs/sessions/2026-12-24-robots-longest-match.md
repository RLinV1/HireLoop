# robots.txt longest match (issue #335)

## What changed

`polite._Rules` matches robots.txt as RFC 9309 says (`scraper/docs/coverage.md`,
"How robots.txt is matched"). Fetching, errors, caching and Crawl-delay are
unchanged.

## Checked on real hosts (robots.txt only)

The 193 hosts with more than one board and 200 sampled others: no board changed
verdict. The check is thin for Workday: 265 of the 393 answered 429, which
`Robots` treats as "no rules" (a 4xx), so their files were not read. Four
Workday files read in a second slow pass gave the same verdicts, old and new.

careers.qualcomm.com (Eightfold) now allows `/careers` and `/api/pcsx`. No
Eightfold board is in `boards.csv`.

## Left

- Whether a 429 on robots.txt should mean "disallow for this run" rather than
  "no rules".
- On this PC, Python refused Workday's certificate as expired until
  `SSL_CERT_FILE` pointed at certifi's bundle.
