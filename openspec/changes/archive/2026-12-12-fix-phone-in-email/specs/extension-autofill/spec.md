## ADDED Requirements

### Requirement: A phone number is never read from an email or link
The resume contact reader SHALL ignore digits that are part of an email
address or a web address when it reads the phone number.

#### Scenario: Digits in an email
- **WHEN** a resume header has only the email `jordan.rivera.1797067080756@example.com` and no phone line
- **THEN** no phone number is read
