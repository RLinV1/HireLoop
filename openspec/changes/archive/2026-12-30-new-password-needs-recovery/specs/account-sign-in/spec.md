## ADDED Requirements

### Requirement: Only a fresh reset link sets a password without the old one

`/login/new-password` SHALL set a new password only for a session that an email link (a password reset link) opened in the last 30 minutes, as the session token's signed `amr` claim shows. Any other session SHALL change its password in Settings > Sign-In & Security, which asks for the current one.

#### Scenario: A reset link opens the page

- **WHEN** a person opens a password reset link and sets a new password within 30 minutes
- **THEN** the new password is saved

#### Scenario: A signed-in session without a reset link

- **WHEN** a person signed in with a password or Google opens `/login/new-password`
- **THEN** they are sent to Settings > Sign-In & Security, and a direct submit of the form is refused with "Your reset link has expired"

#### Scenario: An old reset session

- **WHEN** more than 30 minutes have passed since the reset link opened the session
- **THEN** the form is refused with "Your reset link has expired"
