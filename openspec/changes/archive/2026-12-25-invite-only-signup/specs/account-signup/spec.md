## ADDED Requirements

### Requirement: Sign-up can be invite-only
When `SIGNUP_ALLOWED_EMAILS` is set, HireLoop SHALL make an account only for an email on that list or at a listed `@domain`, ignoring letter case, for email and provider sign-up alike. When it is empty, anyone SHALL be able to sign up. An account that already exists SHALL keep working.

#### Scenario: An invited email
- **WHEN** someone signs up with an email on the list
- **THEN** the account is created as usual

#### Scenario: An email that is not invited
- **WHEN** someone signs up with an email that is not on the list
- **THEN** no account is made, no email is sent and the form says the HireLoop is invite-only

#### Scenario: A provider sign-in that is not invited
- **WHEN** someone who is not on the list signs in with Google for the first time
- **THEN** they are signed out and /login says the HireLoop is invite-only

#### Scenario: Invited after being refused
- **WHEN** someone refused with Google is added to the list and signs up with email
- **THEN** the account is created as for anyone else

## MODIFIED Requirements

### Requirement: Email confirmation is off unless the stack turns it on
A self-hosted Compose stack SHALL let a new account sign in at once unless
`AUTH_AUTOCONFIRM=false` is set. The live site's host files SHALL always ask
for the emailed confirmation link.

#### Scenario: A new self-hosted stack
- **WHEN** someone signs up on a stack whose `.env` does not name `AUTH_AUTOCONFIRM`
- **THEN** the account is confirmed and can sign in at once, and no email is sent

#### Scenario: Confirmation turned on
- **WHEN** someone signs up on a stack with `AUTH_AUTOCONFIRM=false`
- **THEN** a confirmation link is emailed and sign-in waits until it is opened

#### Scenario: The live site
- **WHEN** the live site's host files run with an `.env` that says `AUTH_AUTOCONFIRM=true`
- **THEN** a new account still needs the emailed link
