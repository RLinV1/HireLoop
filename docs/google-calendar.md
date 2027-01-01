# Google Calendar

A person connects Google Calendar in Settings > Integrations. HireLoop makes
its own calendar, named **HireLoop**, in their Google account and keeps it up
to date. It goes one way, from HireLoop to Google.

## What goes on it

| In HireLoop | On the calendar |
| --- | --- |
| An interview, assessment or follow-up the person added | Its time (an hour when it has no end) or its day, with the note and the meeting link |
| Apply By | An all-day entry, until they apply |
| An offer's Answer By | An all-day entry, while the job is at Offer |

Left out: events read from an email (their time is when the email came),
skipped jobs, and any date already past when it would be added.

An event deleted in Google Calendar stays deleted until it changes in
HireLoop. A change made in Google Calendar is not read back, and the next
change in HireLoop replaces it.

## Setup

It needs the Google client from `gmail-notifications.md`, "2b. Sign in with
Google". In the same Google Cloud project:

1. Turn on the **Google Calendar API**.
2. On the OAuth consent screen, add the scope
   `https://www.googleapis.com/auth/calendar.app.created`.
3. Set `GOOGLE_CALENDAR_ENABLED=true` in `selfhost/.env`, then run
   `docker compose -f selfhost/docker-compose.yml up -d`.

The redirect address is the one Gmail already uses. The same Google limits
apply: a warning screen and 100 people without Google's verification, and a
sign-in that ends every 7 days while the app is in Testing.

## How it works

- `backend/app/services/google_calendar.py`. Every 2 minutes for each
  connection, `sync` works out what the calendar should hold and compares it
  with `calendar_connections.synced` (event id to fingerprint). It calls Google
  only for a difference, 100 at most each time, and waits 15 minutes after a
  failure.
- Event ids come from HireLoop's own ids, so a repeat updates an event and
  never makes a second one. A calendar deleted in Google is made again at the
  next change.
- **One Google grant.** Google ends Gmail's and Calendar's sign-ins together
  when either token is revoked. So each Disconnect revokes only when the other
  does not use the same account (`uses_account`, `_revoke_unless_gmail`).
- The callback is `/gmail/oauth/callback` for both. The signed state's
  `purpose` names the connection, and the website finishes it at
  `/settings/integrations/calendar-finish` with the signed-in person's token.
  `/settings/notifications/gmail-finish` is Gmail's.
- The phone and desktop apps open Google in the system browser, so
  `?calendar=connected` comes back there, not in the app. After Connect, the
  row (`calendar-card.tsx`) asks for the status every 5 seconds until it is
  connected, so the app's own page catches up, as the Gmail card does.
- Tests: `backend/tests/test_google_calendar.py` (Google is faked).
