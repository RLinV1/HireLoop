# No 502 during a deploy (2026-12-27)

**Asked:** Raymond opened the scrape health page during a deploy and got an
error. The whole site answered 502 for a minute or two.

**Cause:** `docker compose up` stops every changed container before it starts
any, so the website and the API were down together.

**Changed:** the front server holds requests for up to 75 seconds, under
Cloudflare's 100 second limit. A deploy replaces the API first, then the
website. The front server is recreated when its Caddyfile changes.

**Left:** the deploy that brings this change still shows the old gap. Watch the
one after it.
