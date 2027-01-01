# 2026-12-31: Gmail is connected in Integrations

Raymond asked for this: the connection is an integration, only verification codes need it, and the switches should come in his order.

## What changed

- Settings > Integrations has Gmail first, with Connect or Disconnect and what it is used for.
- Settings > Notifications has only switches: verification codes, follow-ups, submitted, new matches, needs input, errors. Without Gmail's permission the codes row says to connect in Integrations, and its Connect opens that page.
- On a self-hosted server, the application email switches show in Notifications once Gmail is connected; before that one row leads to Integrations. A Gmail connected only for sending shows an Allow Verification Codes button under its row: a second row looked like a second connection (Raymond).

## Decisions

- Google's return address (`/settings/notifications/gmail-finish`) and the extension's `?turn_on=codes` address did not move, so installed extensions and desktop apps keep working. Both end on Integrations.
- The two sections share one status through a window event (`use-gmail-status.ts`), and only the Gmail card polls.

## Checked

Drawn with faked data in Chrome: live site and self-hosted, connected and not, and the codes row after Disconnect. Not checked with a real Google account.
