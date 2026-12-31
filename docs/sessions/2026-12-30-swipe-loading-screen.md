# 2026-12-30: Swipe's loading screen

What changed (issue 583): Swipe has a `loading.tsx`, and it shares one settings read with the Auto Apply frame (`frontend/src/lib/auto-apply-settings-once.ts`).

Decisions: the issue also named Calendar, Passwords, Profile, Search, Inbox and Auto Apply > Info. None got a loading screen. Profile and Search stream their parts behind placeholders of their own, Passwords and Info read in the browser and draw at once, and Calendar and Inbox are switched off (`CALENDAR_LIVE`, `INBOX_LIVE`). `home/loading.tsx` says why a skeleton on a page that draws fast makes it slower.

Left: Calendar and Inbox need one if they are switched on again.
