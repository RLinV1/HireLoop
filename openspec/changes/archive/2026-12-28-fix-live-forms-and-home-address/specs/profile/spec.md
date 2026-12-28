## ADDED Requirements

### Requirement: The Address answers have a city and a county
The Address group on My Profile SHALL ask for Street Address, City, ZIP or Postal Code and County. It SHALL say that an empty City uses the profile's location.

#### Scenario: Living outside the location's city
- **WHEN** the user saves City "Brooklyn" while the location is "New York, NY"
- **THEN** both are kept
