# Google Calendar (2027-01-01)

- **Changed:** Settings > Integrations connects Google Calendar. HireLoop makes
  its own calendar and keeps interviews, assessments, follow-ups, Apply By and
  Answer By on it (`docs/google-calendar.md`). Migration `d4a8c1e7f352`.
- **Decided:** a separate calendar (Raymond's call), so HireLoop never sees the
  person's others. A timer compares and sends, so no route had to change.
  Disconnect deletes the calendar. Off until `GOOGLE_CALENDAR_ENABLED=true`.
- **Left:** on the live site, turn on the Calendar API, add the scope and set
  the switch. Not tried against the real Google yet; the tests fake it.
