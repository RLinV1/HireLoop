## Why

The scraper matched robots.txt with Python's `urllib.robotparser`, which takes the first matching rule and reads `*` in a path as a plain character. A wildcard `Disallow` was not honoured, and an `Allow` after `Disallow: /` was ignored (issue #335).

## What Changes

- `polite.Robots` matches rules as RFC 9309 says: every group naming our product token merged (else the `*` groups), the longest matching pattern wins, `Allow` wins a tie, `*` and a trailing `$` work, percent-encoding is compared in one form, and `/robots.txt` is always allowed.
- A group that names only part of our product token (`scraper`) no longer counts for the rules.
- Fetching, error handling, caching and Crawl-delay are unchanged.

## Impact

`scraper/workit_scraper/polite.py`, so also the backend's scrape worker and logo reader, which use `Robots`. Some boards may become readable or be skipped.
