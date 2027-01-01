## Approaches

1. **A calendar of HireLoop's own (chosen by Raymond).** Scope `calendar.app.created`: HireLoop can touch only calendars it made. The person can hide, recolor or delete it in one step.
2. **Events on the person's main calendar.** Needs `calendar.events`, which reads and changes every event they have.
3. **A subscribe link.** No Google sign-in, but Google refreshes it about once a day.

## Decisions

- **A timer, not hooks.** Dates change in many places (the tracker, merges, the extension, MCP). Every 2 minutes the API works out what the calendar should hold and compares it with what it last sent (`synced`: event id to fingerprint). No difference means no call to Google. A hook in each writer would miss one.
- **Ids we choose.** Each Google event id comes from the HireLoop row, so sending one twice updates it and never makes a second one.
- **Nothing old is added.** A date goes in only when it is today or later. One already there stays after it passes.
- **Emailed events stay out.** Their time is when the email came, not when to be somewhere.
- **One grant.** Gmail and Calendar hold separate tokens from one Google client, and Google ends the whole grant with either. So a disconnect revokes only when the other one does not use that account.
- **One redirect address.** The callback stays `/gmail/oauth/callback`, so nobody registers a second one. The signed state says which connection it is for.
- **Off by default.** A server whose Google project has no Calendar API would offer a Connect that fails.
