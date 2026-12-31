## Why

Two reads answered every row ever stored, and both grow without end once Gmail reading is on (issue 585).

## What Changes

- Events and emails come 50 at a time, 100 at most, with a `before` cursor
- The website still reads every accepted event, 100 at a time, so no interview or date goes missing
- The Inbox has Load More, and its unread count is its own read
- An application's Emails tab asks for that application's emails only

## Impact

Two routes answer a page instead of everything, and events now come newest added first. One new route, `GET /applicants/{id}/emails/count`. No migration. No app calls these routes.
