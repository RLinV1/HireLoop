## MODIFIED Requirements

### Requirement: The sidebar has one row per section

The signed-in web app's sidebar SHALL show Home, Jobs, Auto Apply, Tracker, Documents, Experiences, Passwords and Profile. Jobs and Companies SHALL be tabs of one section, and Resumes, Cover Letters and Application Info SHALL be tabs of Documents. Each page SHALL keep its own address.

#### Scenario: Opening Companies

- **WHEN** the user opens Jobs and presses the Companies tab
- **THEN** the companies list opens at `/companies` and the sidebar's Jobs row stays lit

#### Scenario: Opening Experiences

- **WHEN** the user presses Experiences in the sidebar
- **THEN** the experiences open at `/experiences` and the sidebar's Experiences row is lit

#### Scenario: Opening Application Info

- **WHEN** the user opens Documents and presses the Application Info tab
- **THEN** it opens at `/auto-apply/info` and the sidebar lights Documents, not Auto Apply

#### Scenario: Opening Profile

- **WHEN** the user presses Profile in the sidebar
- **THEN** the profile opens at `/profile` and the sidebar's Profile row is lit
