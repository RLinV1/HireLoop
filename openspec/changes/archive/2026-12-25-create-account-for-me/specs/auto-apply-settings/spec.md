## ADDED Requirements

### Requirement: Create Accounts for Me is an account-wide choice

The website SHALL show Create Accounts for Me in Settings > Auto Apply, on until the user turns it off. The server SHALL keep one value per applicant and SHALL keep it when a save omits it.

#### Scenario: A new user

- **WHEN** a user who never changed it opens Settings > Auto Apply
- **THEN** the switch is on

#### Scenario: An older app saves

- **WHEN** a save does not name the setting
- **THEN** the stored value stays
