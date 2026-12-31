## MODIFIED Requirements

### Requirement: Home shows the profile

Home SHALL show the applicant's photo, name, headline, email, phone, location, newest school, LinkedIn and latest experience, and no other profile details, with an Edit button that opens the profile. A missing one SHALL show as a link to add it. While a phone, a location, a link, work authorization or visa sponsorship is missing, the card SHALL say Unfinished with how many are left, linked to the first of them.

#### Scenario: Editing from Home

- **WHEN** the user presses Edit on Home's profile card
- **THEN** the Profile page opens

#### Scenario: The profile can't be read

- **WHEN** the profile fails to load
- **THEN** the card says so and the rest of Home still shows

#### Scenario: No education saved

- **WHEN** a user with no school in their experiences opens Home
- **THEN** the card shows Add Education, which opens Experiences

#### Scenario: Experiences can't be read

- **WHEN** the user's experiences fail to load
- **THEN** the card leaves those lines out and never calls them missing

#### Scenario: Only work authorization is missing

- **WHEN** a user who has answered everything but work authorization presses the count beside Unfinished
- **THEN** the profile opens at Work Authorization
