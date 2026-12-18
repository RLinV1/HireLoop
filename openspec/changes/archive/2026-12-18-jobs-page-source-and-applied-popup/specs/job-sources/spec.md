## ADDED Requirements

### Requirement: A job card names the posting's site
A job card SHALL show the name of the site its application link opens: the hiring system or job site when HireLoop knows the host, else "Company Site". A posting with no usable link SHALL show no site.

#### Scenario: A hiring system
- **WHEN** a posting's link is on `boards.greenhouse.io`
- **THEN** its card shows "Greenhouse"

#### Scenario: A company's own careers page
- **WHEN** a posting's link is on a host HireLoop does not know
- **THEN** its card shows "Company Site"
