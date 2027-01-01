## ADDED Requirements

### Requirement: The desktop app works with a website served under a path
For a website served under a path, such as `https://host/hireloop`, the desktop app SHALL read each page's path under that path, one whole segment at a time, for the last page and for noticing a sign-in or sign-out. A remembered page SHALL open only on the website's own origin and under its path.

#### Scenario: The last page under a path
- **WHEN** a person quits the app on `https://host/hireloop/applications` and starts it again while signed in
- **THEN** the app opens `https://host/hireloop/applications`

#### Scenario: Signed out under a path
- **WHEN** the applicant signs out on the website at `https://host/hireloop`
- **THEN** the tray says signed out at once

#### Scenario: A page that would leave the path
- **WHEN** the remembered page has a segment that reads as `..`, such as `%2e%2e`
- **THEN** it is not opened, and the app opens as before
