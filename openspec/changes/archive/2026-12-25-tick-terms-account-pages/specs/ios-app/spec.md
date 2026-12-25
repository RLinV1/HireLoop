## MODIFIED Requirements

### Requirement: The iOS Auto Apply tab holds its settings and the statistics

The Auto Apply tab SHALL show Submit for me as the server keeps it, save a change at once over the server's current settings, and show the statistics under it.

#### Scenario: Turning Submit for me off on iOS

- **WHEN** the applicant turns off Submit for me on the Auto Apply tab
- **THEN** the server keeps it off, and the website's Swipe choice stays as it was

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile
