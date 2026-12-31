## ADDED Requirements

### Requirement: Typed letters have a cap that holds under load
HireLoop SHALL keep at most 200 cover letters a user typed or pasted and refuse one more with a message to delete one first. The cap, and the cap on uploaded letters, SHALL hold when requests are sent at the same time. Making two letters the default at the same time SHALL leave exactly one default.

#### Scenario: Past the cap
- **WHEN** a user with 200 typed letters saves another
- **THEN** HireLoop refuses it and says to delete one first

#### Scenario: Two defaults at once
- **WHEN** two letters are made the default at the same moment
- **THEN** both requests succeed and one letter is the default
