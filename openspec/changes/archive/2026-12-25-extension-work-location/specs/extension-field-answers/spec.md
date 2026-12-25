## ADDED Requirements

### Requirement: A question about where the applicant will work gets the work location
The extension SHALL answer a question asking where the applicant will work from with the saved work location, matching lists by that place's own state and country. With no work location saved it SHALL use the home location and mark the field to check. A question about where the applicant lives SHALL still get the home location, and a question about a preferred place, an office or a move SHALL NOT get the work location.

#### Scenario: A work location is saved
- **WHEN** the work location is "Austin, TX", the home location is "Stony Brook, NY" and the form asks "Where do you plan on working from?"
- **THEN** the box gets "Austin, TX"

#### Scenario: No work location is saved
- **WHEN** only the home location is saved
- **THEN** the box gets the home location and the panel asks the applicant to check it

#### Scenario: A list of countries
- **WHEN** the work location is "London, England, United Kingdom", the home is in the United States and the question is a list of countries
- **THEN** "United Kingdom" is picked
