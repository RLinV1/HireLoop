## ADDED Requirements

### Requirement: The extension's Settings shows Create Accounts for Me
The panel's Settings SHALL show the applicant's Create Accounts for Me setting as Create Accounts and Sign In for Me, and SHALL save a change to the server without touching the other Auto Apply settings. A web page SHALL NOT be able to read or change it. While it cannot be read it SHALL NOT be changeable.

#### Scenario: Turned off in the panel

- **WHEN** the person unticks it in the panel
- **THEN** the website's Settings shows it off, and no later fill presses Create Account or Sign In

#### Scenario: The save fails

- **WHEN** the server can't be reached
- **THEN** the tick goes back to what is saved and the panel says why
