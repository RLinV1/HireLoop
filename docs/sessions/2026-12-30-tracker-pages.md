# 2026-12-30: Pages for tracker events and emails

Issue 585.

- The cursor is the last event's id. Rows are ordered by the time they were added, then by id, so two added at one instant are neither skipped nor repeated.
- The Tracker needs every accepted event (timelines, Home, the Calendar), so the website reads all pages. The gain is that no single answer grows without end.
- How many emails the Inbox shows is in its address (`?shown=`), so Refresh keeps them, and a link to an older email loads down to it.
- The Inbox is still switched off (`INBOX_LIVE`), so Load More shows once it is on.
