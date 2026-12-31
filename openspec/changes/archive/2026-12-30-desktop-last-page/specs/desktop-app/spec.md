## ADDED Requirements

### Requirement: The desktop app opens on the last page
The desktop app SHALL remember the path of the last page of the applicant's own on the website and open it at the next start. It SHALL never remember a sign-in, session, saved password or admin page, nor anything after `?` or `#` in an address, and SHALL forget the page on sign-out and Change Server.

#### Scenario: Still signed in
- **WHEN** a person quits the app on their Applications page and starts it again while signed in
- **THEN** the app opens on Applications

#### Scenario: Signed out
- **WHEN** the person signs out
- **THEN** the page is forgotten and the next start opens as before

#### Scenario: The page is gone
- **WHEN** the website answers the remembered page with an error
- **THEN** the app opens Home
