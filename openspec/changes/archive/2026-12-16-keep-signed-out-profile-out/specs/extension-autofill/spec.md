## ADDED Requirements

### Requirement: A signed-out applicant's data is never kept or served

The extension SHALL refuse an answer to a request for the applicant's data that began before a sign-out. It SHALL NOT cache that answer or hand it to a page, and SHALL answer "Sign in from the HireLoop side panel first." instead.

#### Scenario: Sign out while the profile is on its way

- **WHEN** the applicant signs out after the extension asked the server for their data and before the server answered
- **THEN** the late answer is refused with "Sign in from the HireLoop side panel first.", none of the profile reaches the page, and nothing is saved in the session cache

#### Scenario: The next request after that sign-out

- **WHEN** a page asks for the applicant's data after that sign-out and nobody has signed in
- **THEN** the request is refused until someone signs in
