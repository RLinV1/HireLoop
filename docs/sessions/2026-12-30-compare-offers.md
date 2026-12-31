# 2026-12-30: Compare offers

Issue 580. What the applicant types is one JSON value on the application, checked by `OfferDetails`, because nothing searches or sorts it in the database.

- The day to answer by is an `answer-by` entry in `eventsOf`, so the timeline and the Calendar need no code of their own. The Calendar page is still switched off (`CALENDAR_LIVE`), so it shows there once that is on.
- On Home it comes before the profile reminder and the follow-up suggestion: it is the one with a deadline.
- Amounts are in US dollars.

Left: other open pull requests add migrations after the same one. After one merges, point the next one's `down_revision` at it.
