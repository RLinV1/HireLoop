## MODIFIED Requirements

### Requirement: A sign-in provider's button is shown only when it can work
HireLoop SHALL draw the Google, LinkedIn and GitHub buttons on /login and /signup only for a provider that is switched on: Google when HireLoop's own Google callback is set up or the auth service has it on, LinkedIn and GitHub when the auth service has them on. When the auth service's settings cannot be read, it SHALL draw all three.

#### Scenario: Both providers are off
- **WHEN** the auth service reports Google, LinkedIn and GitHub off and no own Google callback is set up
- **THEN** /login and /signup show only the email form, with no gap and no "or sign in with email" line

#### Scenario: One provider is on
- **WHEN** the auth service reports only LinkedIn on
- **THEN** the pages draw the LinkedIn button alone, above the email divider

#### Scenario: The settings cannot be read
- **WHEN** the auth service does not answer within 2 seconds
- **THEN** all three buttons are drawn and the email form works as before

#### Scenario: Only GitHub is on
- **WHEN** the auth service reports only GitHub on
- **THEN** /login and /signup draw the GitHub button alone, above the email divider
