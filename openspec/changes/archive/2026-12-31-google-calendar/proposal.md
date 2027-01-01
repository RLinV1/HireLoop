## Why

Interviews and deadlines live only in HireLoop, so a person has to copy each one into the calendar they use. Settings has shown a Google Calendar row marked Coming Soon. Raymond asked for it (2026-12-31) and chose a separate calendar.

## What Changes

- Settings > Integrations connects Google Calendar. HireLoop makes its own calendar named **HireLoop** in the person's Google account and keeps it up to date, one way, from HireLoop to Google.
- It holds the interviews, assessments and follow-ups the person added, each Apply By day until they apply, and each offer's Answer By day.
- HireLoop can see and change only calendars it made. It never reads the person's own calendars.
- Disconnecting asks first, then deletes the HireLoop calendar.
- It is off until the operator sets `GOOGLE_CALENDAR_ENABLED=true`.

## Impact

- New table `calendar_connections` (migration), service `google_calendar.py`, routes under `/applicants/{id}/calendar`.
- New outbound host `www.googleapis.com/calendar`, listed in `selfhost/NO-PHONE-HOME.md`.
- Gmail's Disconnect no longer revokes at Google while the same account still serves Google Calendar, since Google ends the whole grant.
