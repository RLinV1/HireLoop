## ADDED Requirements

### Requirement: Forgot Password checks for bots
Where Turnstile keys are set, Forgot Password SHALL send a reset email only for a token made by its own form on this site's hostname. An error SHALL keep the typed email in the field.

#### Scenario: A script with no token
- **WHEN** a request asks for a reset email with no token, or with one made by another form or site
- **THEN** no email is sent and the page asks for the check

#### Scenario: No Turnstile keys
- **WHEN** the server has no Turnstile keys
- **THEN** Forgot Password works with no check
