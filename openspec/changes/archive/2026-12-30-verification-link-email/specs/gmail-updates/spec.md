## ADDED Requirements

### Requirement: A verification link is answered only for the envelope
The server SHALL answer a verification link only to the envelope's check, when no code was found and the email's sender belongs to the page. The link SHALL be https, on the page's host or its hiring system, and never a tracking or redirect address. On a page whose host names a Workday company, the link SHALL be on that same host. Its words or path SHALL say verify, activate or confirm. Two different links SHALL give none. The server SHALL NOT open the link.

#### Scenario: A link and no code
- **WHEN** the envelope checks and the page's site emailed one verification link and no code
- **THEN** the server answers the link, the sender and the time

#### Scenario: The automatic check
- **WHEN** the automatic check runs and the site emailed only a link
- **THEN** the server answers that there is no code, and no link

#### Scenario: Another company on Workday
- **WHEN** the page is on one company's `myworkdayjobs.com` host and the link is on another's
- **THEN** no link is answered

#### Scenario: Two different links
- **WHEN** the emails hold two different verification links for the page
- **THEN** no link is answered

## MODIFIED Requirements

### Requirement: Nothing read for a code is kept
The server SHALL NOT store or log the code, the verification link, the subject or the body. Its answer SHALL hold only the code or the link, the sender, the time and whether the email matches the page, and SHALL NOT be cached.

#### Scenario: A code is found
- **WHEN** the server answers a code
- **THEN** no table and no log holds the code, the subject or the body
