# job-location-filter Specification

## Purpose

Which jobs the Jobs page's Location filter keeps around a city (`backend/app/services/near_city.py`).

## Requirements

### Requirement: Jobs near a city

The Jobs page SHALL let a person keep the jobs in up to 10 US cities they pick, alone or within 10, 25, 50, 100 or 200 miles of them. One distance SHALL apply to every picked city.

#### Scenario: A job across the state line

- **WHEN** a person picks New York, NY and 50 miles
- **THEN** a job in Jersey City, NJ is listed
- **AND** a job in Buffalo, NY is not

#### Scenario: A longer location text

- **WHEN** a job's location reads "Newark, NJ, US, 07102"
- **THEN** it is measured from Newark, NJ

#### Scenario: Two cities

- **WHEN** a person picks New York, NY and Boston, MA
- **THEN** jobs around either city are listed

#### Scenario: The distance stays

- **WHEN** a person who picked 100 miles picks another city
- **THEN** the distance is still 100 miles

### Requirement: Jobs that cannot be measured

The filter SHALL keep a job in the picked city's state that names no city there, and a remote job that names no place.

#### Scenario: Only the state is named

- **WHEN** a person picks New York, NY and 10 miles, and a job's location reads "New York"
- **THEN** the job is listed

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
