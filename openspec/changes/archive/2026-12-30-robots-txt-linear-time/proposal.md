## Why

Reading a robots.txt grew with the square of its size: a 540 KB file took 13.5 s on Python 3.12, and on Python 3.13 urllib's parser, which ran alongside HireLoop's own, took 333 s on the repo's hostile-file test. The API reads robots.txt to fetch a company logo from a public route, so one large file could hold a worker thread for minutes.

## What Changes

- The Crawl-delay pass finds each group's first number once, in one pass.
- urllib's parser is no longer run; HireLoop's own groups already decide every rule and delay.
- Only the first 500 KiB and 50,000 lines of a robots.txt are read, as Google does.

## Impact

`scraper/workit_scraper/polite.py`, used by the scraper and the API's logo reader. Normal files match exactly as before.
