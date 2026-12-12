## MODIFIED Requirements

### Requirement: Website icons are served from the stack

The API SHALL serve a company website's own icon at `GET /company-logos/{domain}`, read from that website at most once per 30 days (7 when it answered with no icon) and kept in the database. It SHALL answer 404 without reading anything for a domain no job posting names, SHALL read only from public addresses, and SHALL send each request to the address it checked.

#### Scenario: First and later asks

- **WHEN** the Jobs page asks for `acme.com`'s icon twice and a posting names `acme.com`
- **THEN** the website is read once and both answers are the same image

#### Scenario: A domain no posting names

- **WHEN** anyone asks for `internal.example`
- **THEN** the API answers 404 and reads nothing

#### Scenario: A name that resolves differently on connect

- **WHEN** `acme.com` resolves to a public address for the check
- **THEN** the request is sent to that address, with `acme.com` as its Host and TLS name, and never to whatever the name resolves to later

## ADDED Requirements

### Requirement: A website not reached is tried again soon

A read that could not reach the website just now (a timeout, a network error, a 5xx, an unreadable robots.txt) SHALL store nothing and SHALL be tried again after 15 minutes. Until then the API SHALL serve an icon stored earlier, or answer 404 with `Cache-Control: no-store`.

#### Scenario: A site that times out

- **WHEN** reading `acme.com` times out and no icon is stored
- **THEN** the API answers 404 `no-store`, stores no miss, and reads the site again on an ask after 15 minutes

#### Scenario: A site that times out with an old icon

- **WHEN** reading `acme.com` times out and an icon from an earlier read is stored
- **THEN** the API serves that icon
