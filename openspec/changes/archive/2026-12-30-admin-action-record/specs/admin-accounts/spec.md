## ADDED Requirements

### Requirement: Admin actions are recorded
HireLoop SHALL keep one record each time an admin makes or revokes an admin, deletes an account, or approves or declines a waitlist request: the admin's email, the action, the account's email and the time. An action that changes nothing SHALL leave no record. Only a main admin SHALL read them, on the Admin page's Activity tab, newest first. A record SHALL outlive both accounts and SHALL be removed once it is over a year old and another is written.

#### Scenario: An admin deletes an account
- **WHEN** an admin deletes a user
- **THEN** the main admin sees who deleted which account, and when

#### Scenario: An admin who is not a main admin
- **WHEN** a promoted admin asks for the record
- **THEN** the API refuses and the Admin page shows no Activity tab
