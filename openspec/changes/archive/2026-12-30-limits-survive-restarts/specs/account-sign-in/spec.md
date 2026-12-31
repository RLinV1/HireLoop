## ADDED Requirements

### Requirement: Password and code limits survive a restart
The limits on wrong passwords, Gmail app passwords, password reveals and Gmail code checks SHALL be kept in the database, so a restart does not reset them and every API process counts together. HireLoop SHALL store a hash in place of the email or address, and SHALL remove a try once it no longer counts.

#### Scenario: The server restarts
- **WHEN** someone has used every wrong password for an email and the API restarts
- **THEN** the next try is still refused, with how long to wait

#### Scenario: Two API processes
- **WHEN** wrong passwords for one email reach two processes
- **THEN** they count toward one limit
