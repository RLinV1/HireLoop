## ADDED Requirements

### Requirement: Easy passwords are refused

HireLoop SHALL refuse a new password that is common or easy to guess, or that is easy to guess once the person's name, email and "hireloop" are taken out of it, on sign-up, on the reset page and in Settings. The message SHALL say how to choose a better one. The check SHALL run on HireLoop's own server and send the password nowhere. A password set before SHALL keep working.

#### Scenario: A common password
- **WHEN** a person signs up with "password123" or "P@ssw0rd2027"
- **THEN** no account is made and the form says the password is too easy to guess

#### Scenario: The person's own name
- **WHEN** John Smith changes the password to "JohnSmith99" in Settings
- **THEN** it is refused and the old password stays

#### Scenario: A few random words
- **WHEN** a person signs up with "purple-tiger-lamp"
- **THEN** the password is accepted

#### Scenario: A reset
- **WHEN** a person opens a reset link and types "qwertyuiop"
- **THEN** it is refused and the old password stays
