## RENAMED Requirements

- FROM: `### Requirement: Auto Apply signs in once with the saved account`
- TO: `### Requirement: A fill signs in once with the saved account`

## MODIFIED Requirements

### Requirement: A fill signs in once with the saved account
In a tab where the person pressed Fill or Auto Apply opened the job, with Create Accounts for Me on, a fill SHALL press Sign In on a form holding the site's one saved account. It SHALL press once for each site and account until that site lets the applicant in. It SHALL NOT press with a CAPTCHA, a code box, an error on the page, somebody typing, more than one Sign In button, or in a queue tab that was refilled after a restart.

#### Scenario: A queued job behind a sign-in

- **WHEN** Auto Apply opens a job whose site shows a Sign In form with the saved account
- **THEN** Sign In is pressed once and the panel says so

#### Scenario: The site refuses the password

- **WHEN** the Sign In form comes back after the press
- **THEN** it is not pressed again, and the panel says why

#### Scenario: A tab the applicant opened

- **WHEN** the applicant presses Fill on a Sign In form outside Auto Apply
- **THEN** the boxes are filled and Sign In is pressed once

#### Scenario: Workday opens the next page

- **WHEN** Workday loads the application after the press
- **THEN** that page is filled without another press of Fill
