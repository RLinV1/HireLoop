# Workday refusals counted per data center

- One refusal count for all of Workday let the data centers that refuse most (`wd1`, `wd3`, `wd5`) end the round for the rest. The count is now per data center (`fetch.given_up`).
- Tested from the live site's Google Cloud server: the newer data centers answered 23 of 24 requests. About 200 of the 1,731 Workday boards are on them. Numbers and what did not help are in `scraper/docs/workday.md`.
- The refusals are Cloudflare's bot check. Copying a browser's identity or connection to pass it is ruled out.
- Left: see after a few rounds on the live site how many Workday boards have a `last_read_at`.
