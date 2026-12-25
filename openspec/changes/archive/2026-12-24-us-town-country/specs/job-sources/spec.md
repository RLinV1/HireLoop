## ADDED Requirements

### Requirement: A town is read in the US state or country written after it
A posting's location that names the USA SHALL NOT be read as a city outside the US, unless that city has a million people or more and the location also names another US city. A US state written after a town the data knows only abroad SHALL place the town in that state, unless that town has a million people or more. Places joined with "; " SHALL each be read on their own.

#### Scenario: A US town named like a city abroad
- **WHEN** a posting's location is "Liverpool, New York, USA"
- **THEN** location filters find it under New York only

#### Scenario: The city abroad
- **WHEN** a posting's location is "Liverpool, UK" or "Liverpool"
- **THEN** it is filed outside the US

#### Scenario: A list of places
- **WHEN** a posting's location is "London; New York, NY", "London, New York" or "London, New York, USA"
- **THEN** it is filed both outside the US and under New York
