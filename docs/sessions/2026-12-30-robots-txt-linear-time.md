# 2026-12-30: robots.txt in linear time

What changed: `polite._crawl_delays` looped over a group's agents for every rule line (quadratic), and `_Rules.parse` also ran urllib's parser, which on Python 3.13 took 333 s on `test_a_hostile_file_finishes_fast`. Both passes are now linear, urllib's parser no longer runs, and a robots.txt is read up to 500 KiB and 50,000 lines.

Decisions: urllib's Crawl-delay fallback was dropped: our own `_delays` covers every agent urllib would match (exact name, a name inside our token, `*`). 50,000 lines rather than 10,000, so a real 500 KiB file of short lines is read whole.

Left: nothing. The API's logo reader also gets a concurrency cap in its own PR.
