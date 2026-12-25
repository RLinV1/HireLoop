## ADDED Requirements

### Requirement: A saved sign-in page is only a web address

The API SHALL keep a saved account's sign-in page only when it is an http or https address, and the Passwords page SHALL print the account's name as a link only for such an address.

#### Scenario: A stored address that is not a web one

- **WHEN** a saved account's sign-in page reads `javascript://example.com/...`
- **THEN** the Passwords page prints the account's name as plain text, with no link
