## ADDED Requirements

### Requirement: The www host's favicon is tried when no home page can be read

When no home page of a domain can be read, the API SHALL also try `/favicon.ico` on `www.<domain>`, after the bare domain, within the same limits. It SHALL honour that host's own robots.txt, read only from public addresses, and accept only images by their bytes. It SHALL NOT work around a site's refusal.

#### Scenario: Home pages refuse, www icon is open

- **WHEN** `acme.com` and `www.acme.com` answer 403 to their home pages and `www.acme.com/favicon.ico` is an image
- **THEN** the API serves that image

#### Scenario: www robots.txt disallows the icon

- **WHEN** `www.acme.com/robots.txt` disallows `/favicon.ico`
- **THEN** that icon is not requested

#### Scenario: The icon is refused too

- **WHEN** every request to `acme.com` answers 403
- **THEN** the domain is a miss and the card shows initials

### Requirement: An older miss is read again

A miss stored before 2026-12-17 21:00 UTC SHALL count as stale, so the site is read again once instead of waiting out its 7 days.

#### Scenario: A miss from before the fix

- **WHEN** a stored miss is older than 2026-12-17 21:00 UTC and the icon is asked for
- **THEN** the website is read again and the answer is stored
