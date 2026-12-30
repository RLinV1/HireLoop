## Why

To fill a verification code, HireLoop asked Google to read a person's mail and also to send mail as them. Sending was only for notification emails to themselves. On the live site HireLoop has its own mail server, so nobody needs to give that permission.

## What Changes

- With `NOTICE_FROM_EMAIL` set, HireLoop sends notification emails itself. The live site sends from `support@` its domain to the person's sign-in email.
- There, the three switches start off, and people who already got these emails keep their choices. One person gets at most 20 a day.
- Verification codes and stage suggestions ask Google only to read. They ask to send only while the person's own Gmail also sends their notifications, which happens only on a self-hosted server.
- The live site's note about Google's approval moves next to the codes switch.

## Capabilities

### New Capabilities

- `notification-emails`: who sends a notification email, to whom, and when.

### Modified Capabilities

- `gmail-updates`: which permissions HireLoop asks Google for, and where the approval note shows.

## Impact

A migration (`a41f7c9e2d58`) adds three switches to `applicant_profiles` and `can_send` to `gmail_connections`. New settings: `NOTICE_FROM_EMAIL`, `SERVER_NOTICE_DAILY_CAP`.
