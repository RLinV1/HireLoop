## ADDED Requirements

### Requirement: The Address boxes suggest and narrow each other
Each Address box on My Profile SHALL suggest US values that fit what the other Address boxes hold, and picking one SHALL fill the other boxes where one value fits and empty those it rules out. When what is typed fits nothing in the other boxes, City, ZIP and County SHALL suggest from the whole country. A box SHALL keep whatever the user types.

#### Scenario: A whole ZIP
- **WHEN** the user types ZIP "11790"
- **THEN** City becomes "Stony Brook" and County becomes "Suffolk"

#### Scenario: A street in the chosen ZIP
- **WHEN** ZIP is "10118" and the user types "350 5th"
- **THEN** only addresses in 10118 are suggested, such as "350 5th Ave"

#### Scenario: Moving to another city
- **WHEN** ZIP is "11790" and the user types City "Austin" and picks Austin, TX
- **THEN** the ZIP is emptied, since it is not in Austin

### Requirement: Street suggestions can be turned off
The API SHALL send a street only to the US Census Bureau's address lookup, with the ZIP or the city and state and nothing else about the user, and only once there is a house number, part of a street name and a place. With `ADDRESS_LOOKUP=0` it SHALL send nothing.

#### Scenario: Turned off
- **WHEN** `ADDRESS_LOOKUP` is `0` and the user types a street
- **THEN** no street is suggested and nothing is sent, while ZIP, City and County still suggest
