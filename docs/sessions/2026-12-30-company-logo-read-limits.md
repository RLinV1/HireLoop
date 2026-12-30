# 2026-12-30: company logo reads have their own small pool

What changed: `company_logos._read_icon` runs `fetch_icon` in a 4-thread pool of its own, shares one read between requests for one domain (a shielded future, so a request that gives up doesn't cancel the others' read), and answers past 32 waiting reads as unreachable with no read and no retry pause.

Decisions: a busy answer sets no `_retry_after`, since the site isn't at fault. The audit also found the robots.txt parse quadratic; that is its own PR (scraper).

Left: nothing.
