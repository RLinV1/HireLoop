## ADDED Requirements

### Requirement: A queued job opens on the page that holds its form

When the posting's hiring system keeps its application form on a page of its own, Auto Apply SHALL open the queued job on that page: Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable `/apply/`, Oracle `/apply/email` and iCIMS `/login`. Any other address SHALL open as given.

#### Scenario: A Lever posting

- **WHEN** a queued job's address is a Lever posting such as `https://jobs.lever.co/acme/<id>`
- **THEN** its tab opens on `https://jobs.lever.co/acme/<id>/apply`

#### Scenario: An iCIMS posting with a query

- **WHEN** a queued job's address is an iCIMS posting ending in `/job?mobile=false`
- **THEN** its tab opens on the same page ending in `/login?mobile=false`

#### Scenario: The address already is the form

- **WHEN** a queued job's address already ends in the form page, such as `/apply` on Lever or `/apply/email` on Oracle
- **THEN** its tab opens on that address unchanged

#### Scenario: Not a hiring system's posting

- **WHEN** a queued job's address is a company page, a hiring system's list of jobs, or a host that only looks like a hiring system
- **THEN** its tab opens on that address unchanged
