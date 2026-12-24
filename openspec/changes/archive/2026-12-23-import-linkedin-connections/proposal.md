## Why

Possible Connections only offers searches. LinkedIn gives each member a file of
their own connections (Connections.csv), so HireLoop can name the people the
applicant already knows at a company without reading LinkedIn.

## What Changes

- An applicant uploads, replaces and removes their Connections.csv in Settings >
  Integrations, by dropping or choosing it. Email addresses are not read or stored.
- Wherever Possible Connections shows, "People You Know at {company}" is listed
  first (at most 10, with a count of the rest).
- New routes `GET`, `PUT`, `DELETE /connections/mine`; `GET /jobs/{id}/connections`
  and `GET /companies/{key}/connections` gain `known`, `known_total` and
  `can_import`.
- With no import, Possible Connections links to the Settings card.
- New table `linkedin_connections` (migration `a2f02dd79159`), deleted with the
  account.

## Capabilities

### New Capabilities

### Modified Capabilities

- `job-connections`: import of the applicant's own connections.

## Impact

`backend/` (table, routes, parser), `frontend/` (Settings card, Possible
Connections, privacy page), `docs/connections.md`. No outbound call, no change
to the extension.
