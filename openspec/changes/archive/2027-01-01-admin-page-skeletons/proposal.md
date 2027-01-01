## Why

A click on an Admin tab or an App Health row changed nothing on screen until every API read behind the page had finished, and no admin page had a loading state. Every tab also waited for the account and the tab counts first. Scrape Health makes about ten database reads for one answer, and the website gave up on it after 10 seconds, so a slow first open ended in an error page.

## What Changes

- The Admin page's tabs move to a layout, so they stay put. Their counts stream in and no longer hold up or break the page.
- Each tab, page number, filter and search draws a skeleton at once and the content streams in.
- The App Health pages draw a skeleton in the admin shell while they read.
- The Scrape Health read may take 30 seconds. Its answer is then kept by the API for 10 minutes, as before.
- The admin sidebar's links prefetch on intent, as the rest of the signed-in app's do.

## Impact

Website only. No migration and no API change. Someone who is not an admin still gets the not found page before any admin screen is sent. The tab counts are read when the Admin page opens and after an admin's own action, not on each tab click.
