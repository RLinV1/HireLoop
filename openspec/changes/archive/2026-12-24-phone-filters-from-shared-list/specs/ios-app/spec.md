## MODIFIED Requirements

### Requirement: Filters narrow the deck

The Swipe tab SHALL offer the Jobs page's filters. A filter that takes its choices from the server SHALL list what the user's server lists, and a chosen value SHALL stay on screen to turn off even when the server no longer lists it. Salary SHALL offer a minimum and a maximum. Within a group any choice SHALL match and groups SHALL combine. A new choice SHALL deal a new deck, and the choices SHALL be kept between launches.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Workplace
- **THEN** only remote matches are dealt, and the Filters chip shows one choice on

#### Scenario: A place from the server's list

- **WHEN** the applicant picks a place the server lists under Location
- **THEN** only matches in that place are dealt

#### Scenario: Salary follows the job types

- **WHEN** the applicant picks only Full-Time, which is paid by the year
- **THEN** Salary offers the yearly presets only, and an hourly minimum that was on is dropped

#### Scenario: A typed role

- **WHEN** the applicant types "C++ Developer" under Other Roles
- **THEN** the deck is dealt again with only matches for that role

### Requirement: An iOS card names the posting's site

A card in the iOS app SHALL name where the posting came from and the site its application link opens, in the website's words, and nothing when the server names no site it knows.

#### Scenario: A Greenhouse posting

- **WHEN** a match on Greenhouse came from the company's own job board
- **THEN** its card says "Company Job Board · Greenhouse" beside when it was posted

#### Scenario: A posting from a public list

- **WHEN** a match on Greenhouse came from Simplify's list
- **THEN** its card says "Simplify · Greenhouse"

## ADDED Requirements

### Requirement: The iOS deck's filters come from the server's shared list

The app SHALL draw the filters the server's shared list has, in its order, and skip a kind it can't draw. The app SHALL use the last list it read, else the one it came with, when the server can't send it.

#### Scenario: A choice the website gained

- **WHEN** the server's list has a choice the app was built without
- **THEN** Filters offers it with no new version of the app

#### Scenario: A server with no list

- **WHEN** the server is older than the shared list
- **THEN** Filters offers the list the app came with
