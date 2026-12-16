## ADDED Requirements

### Requirement: One saved sign-in per site and email

The server SHALL keep at most one saved sign-in for a user, a site and an email or user name. A save or an edit that would make a second SHALL be refused with 409 and the message that the user already saved an account with that email for this site, also when two requests race.

#### Scenario: Two edits race for the same email

- **WHEN** an edit changes a sign-in's email to one the user saved for the same site a moment earlier, after the server's check for a duplicate
- **THEN** the server answers 409 with that message and both saved sign-ins stay as they were
