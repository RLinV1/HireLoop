## ADDED Requirements

### Requirement: The saved phone country picks its own row
When the profile's phone country names a country and several options of a country code list share its code, the extension SHALL pick that country's option, whatever the home country is.

#### Scenario: Canada and the United States
- **WHEN** the profile saved "Canada (+1)", the home location is in the US, and the list has "United States (+1)" and "Canada (+1)"
- **THEN** the extension picks "Canada (+1)"
