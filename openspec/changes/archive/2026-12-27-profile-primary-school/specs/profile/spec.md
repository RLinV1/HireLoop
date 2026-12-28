## ADDED Requirements

### Requirement: The profile card shows the primary resume's school
My Profile's identity card SHALL show the latest school on the user's primary resume, with that school's degree, class year and graduation year. It SHALL show the latest school of all resumes only when the primary resume lists no school or no resume is primary.

#### Scenario: Another resume lists a later school
- **WHEN** the primary resume lists a school ending May 2027 and another resume lists one ending May 2029
- **THEN** the card shows the school ending May 2027 and "Class of 2027"

#### Scenario: The primary resume lists no school
- **WHEN** the primary resume has no Education entry and another resume has one
- **THEN** the card shows the other resume's latest school
