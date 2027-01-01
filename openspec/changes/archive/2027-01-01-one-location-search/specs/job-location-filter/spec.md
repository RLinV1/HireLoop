## MODIFIED Requirements

### Requirement: One Location filter

One search box SHALL find cities, states and countries, and say which each match is. Picked cities and ticked states or countries SHALL be one filter: a job matching any of them is kept. Picking a city SHALL take off its state and country, and ticking a state SHALL take off its cities.

#### Scenario: A city and another state

- **WHEN** a person picks New York, NY and ticks California
- **THEN** jobs around New York City and jobs in California are listed

#### Scenario: A city narrows its state

- **WHEN** New York State is ticked and the person picks New York, NY
- **THEN** the state is unticked and the list narrows to the city and its distance

#### Scenario: A state widens its city

- **WHEN** New York, NY is picked and the person ticks New York State
- **THEN** the city is taken off and the whole state is listed

#### Scenario: One search

- **WHEN** a person types "new" in the Location box
- **THEN** New York and New Jersey are listed as states, and New York, NY as a city
