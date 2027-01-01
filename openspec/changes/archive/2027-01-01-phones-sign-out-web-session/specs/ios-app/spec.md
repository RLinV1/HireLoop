## ADDED Requirements

### Requirement: The iOS app's Sign out ends the website tabs' session at the website

Sign out SHALL send the cookies the website tabs held to the website's `POST /api/sign-out`, giving up after 5 seconds, and SHALL finish even when the website can't be reached.

#### Scenario: The website's session ends at the server

- **WHEN** the applicant signed in to the website in a tab and signs out of the app
- **THEN** the website is asked to end that session, and a copy of its cookies no longer signs in

#### Scenario: The website is off

- **WHEN** the applicant signs out while the website does not answer
- **THEN** Sign out finishes at once and the app shows the sign-in screen
