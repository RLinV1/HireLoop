## ADDED Requirements

### Requirement: Email links open in the mail app
The desktop app SHALL open a `mailto:` link in the system's mail app when it holds an address and only to, cc, bcc, subject and body fields. It SHALL keep every other scheme that is not http or https blocked.

#### Scenario: An email link
- **WHEN** the applicant clicks an email link on the website
- **THEN** the system's mail app opens and the window stays where it was

#### Scenario: An email link that names a file
- **WHEN** a link asks the mail app to attach a file from the computer
- **THEN** nothing opens
