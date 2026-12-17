## ADDED Requirements

### Requirement: A Workday job opens on its application and waits for it

Auto Apply SHALL open a Workday posting on its application, at `/apply/applyManually`, and SHALL report a Workday posting whose own page says it does not exist as closed. On a Workday application page the extension SHALL wait up to 30 seconds for Workday to draw the application itself before it reads the page. It SHALL NOT sign in or create an account.

#### Scenario: A posting address

- **WHEN** a queued job's address is a Workday posting, with a locale or a query
- **THEN** its tab opens on the same address followed by `/apply/applyManually`, with the query kept

#### Scenario: Already in the application

- **WHEN** a queued job's address already ends in `/apply/applyManually`, or is another page of the application
- **THEN** its tab opens on that address unchanged

#### Scenario: A posting that does not exist

- **WHEN** a Workday job's own page says "The page you are looking for doesn't exist"
- **THEN** the job is reported closed, and a Workday page that is not a job's own address is not

#### Scenario: The header is drawn first

- **WHEN** a Workday application page has drawn its header and a Sign In button but not the application
- **THEN** the extension waits, for up to 30 seconds, and reads the page once the application is drawn
