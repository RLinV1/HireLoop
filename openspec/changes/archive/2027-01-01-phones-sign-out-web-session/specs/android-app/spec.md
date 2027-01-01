## MODIFIED Requirements

### Requirement: Sign out leaves nothing of the website behind

Sign out, on the Profile tab, SHALL end the website tabs' own session at the website (`POST /api/sign-out` with their cookies, giving up after 5 seconds), remove the app's downloads that have not finished, clear the website tabs' cookies, web storage and cached pages, and end their in-app views. Sign out SHALL finish even when the website can't be reached.

#### Scenario: Signing in again after Sign out

- **WHEN** the applicant signed in to the website in the Documents tab, signs out of the app and signs in again
- **THEN** the Documents tab shows the website's sign-in page

#### Scenario: The website's session ends at the server

- **WHEN** the applicant signed in to the website in a tab and signs out of the app
- **THEN** the website is asked to end that session, and a copy of its cookies no longer signs in

#### Scenario: The website is off

- **WHEN** the applicant signs out while the website does not answer
- **THEN** Sign out finishes at once and the app shows the sign-in screen
