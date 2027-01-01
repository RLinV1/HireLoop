## MODIFIED Requirements

### Requirement: The HireLoop tab shows the website and stays on it

The Documents and Profile tabs SHALL show the HireLoop website named by the API's `web_url` (or the address the user types), opened on its Resumes and Profile pages, SHALL open any link to another site in Safari, SHALL open no new windows, SHALL refuse invalid certificates, and Sign out, on the Profile tab, SHALL end the tabs' own session at the website (`POST /api/sign-out` with their cookies, giving up after 5 seconds) and clear the website's cookies and storage. Sign out SHALL finish even when the website can't be reached.

#### Scenario: A link to another site

- **WHEN** a page in the Documents tab links to another site
- **THEN** the link opens in Safari and the tab stays on its page

#### Scenario: The website's session ends at the server

- **WHEN** the applicant signed in to the website in a tab and signs out of the app
- **THEN** the website is asked to end that session, and a copy of its cookies no longer signs in

#### Scenario: The website is off

- **WHEN** the applicant signs out while the website does not answer
- **THEN** Sign out finishes at once and the app shows the sign-in screen
