## MODIFIED Requirements

### Requirement: Filters narrow the deck

The Swipe tab SHALL offer the Jobs page's Location, Role, Workplace, Job Type, Experience, Salary, Start Date and Sponsors Visas choices. Location, Role and Start Date SHALL list what the user's server lists, and a chosen value SHALL stay on screen to turn off even when the server no longer lists it. Within a group any choice SHALL match and groups SHALL combine. A new choice SHALL deal a new deck, and the choices SHALL be kept between launches.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Workplace
- **THEN** only remote matches are dealt, and the Filters chip shows one choice on

#### Scenario: A place from the server's list

- **WHEN** the applicant picks a place the server lists under Location
- **THEN** only matches in that place are dealt

#### Scenario: Salary follows the job types

- **WHEN** the applicant picks only Full-Time, which is paid by the year
- **THEN** Salary offers the yearly presets only, and an hourly minimum that was on is dropped
