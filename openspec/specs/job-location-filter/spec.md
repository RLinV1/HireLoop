# job-location-filter Specification

## Purpose

Which jobs the Jobs page's Location filter keeps around a city (`backend/app/services/near_city.py`).

## Requirements

### Requirement: Jobs near a city

The Jobs page SHALL let a person keep the jobs within 10, 25, 50, 100 or 200 miles of a US city they pick.

#### Scenario: A job across the state line

- **WHEN** a person picks New York, NY and 50 miles
- **THEN** a job in Jersey City, NJ is listed
- **AND** a job in Buffalo, NY is not

#### Scenario: A longer location text

- **WHEN** a job's location reads "Newark, NJ, US, 07102"
- **THEN** it is measured from Newark, NJ

#### Scenario: The distance stays

- **WHEN** a person who picked 100 miles picks another city
- **THEN** the distance is still 100 miles

### Requirement: Jobs that cannot be measured

The filter SHALL keep a job in the picked city's state that names no city there, and a remote job that names no place.

#### Scenario: Only the state is named

- **WHEN** a person picks New York, NY and 10 miles, and a job's location reads "New York"
- **THEN** the job is listed

### Requirement: One Location filter

A picked city and ticked states or countries SHALL be one filter: a job matching any of them is kept.

#### Scenario: A city and a state

- **WHEN** a person picks New York, NY with 50 miles and ticks California
- **THEN** jobs near New York City and jobs in California are listed
