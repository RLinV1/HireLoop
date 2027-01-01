# Admin pages load behind a skeleton (2027-01-01)

Raymond found that the Admin tabs and App Health rows lag after a click and sometimes do not load, and asked for a skeleton with the content loading after it.

- Cause of the lag: no admin page had a loading state, so the browser kept the old screen until every read was done, and each tab waited for `/auth/me` and `/admin/counts` first.
- The tabs are in `(seeker)/admin/layout.tsx`. Each tab streams in a `<Suspense>` keyed by the address, because `loading.tsx` does not show again when only the query changes.
- Both admin layouts check the account before the skeleton is sent, so someone else still gets a real 404.
- Likely cause of "doesn't load": Scrape Health's first read passing the website's 10 second limit. It now has 30.

Left: not measured. Google Monitoring returned no `hireloop_http_request_duration_seconds` series for the live site, so how long Scrape Health takes there is unknown. If it is slow, look at its queries first (`scraper_tasks.finished_at` and `job_sources.first_seen_at` have no index). The period links on the App Health pages keep the old numbers on screen until the new ones arrive. Not seen in a browser.
