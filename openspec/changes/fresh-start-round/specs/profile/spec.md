## ADDED Requirements

### Requirement: Location boxes suggest cities
Onboarding's "Where do you live?", My Profile's Location, "Where You'd Like to Work" and "Where You'll Live During the Internship" SHALL suggest up to eight cities as the user types, best match first, and SHALL keep whatever is typed. Picking a place to work SHALL add it to the list.

#### Scenario: Typing a city
- **WHEN** the user types "brook"
- **THEN** "Brooklyn, NY" is the first suggestion

#### Scenario: A place not listed
- **WHEN** the user types a town the list lacks
- **THEN** the text saves as typed
