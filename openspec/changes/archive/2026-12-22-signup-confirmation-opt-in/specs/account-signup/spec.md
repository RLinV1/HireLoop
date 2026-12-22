## ADDED Requirements

### Requirement: Email confirmation is off unless the stack turns it on
A self-hosted Compose stack SHALL let a new account sign in at once unless
`AUTH_AUTOCONFIRM=false` is set. The live site's host files SHALL ask for the
emailed confirmation link unless the setting says otherwise.

#### Scenario: A new self-hosted stack
- **WHEN** someone signs up on a stack whose `.env` does not name `AUTH_AUTOCONFIRM`
- **THEN** the account is confirmed and can sign in at once, and no email is sent

#### Scenario: Confirmation turned on
- **WHEN** someone signs up on a stack with `AUTH_AUTOCONFIRM=false`
- **THEN** a confirmation link is emailed and sign-in waits until it is opened

#### Scenario: The live site
- **WHEN** the live site's host files run with an `.env` that does not name the setting
- **THEN** a new account needs the emailed link
