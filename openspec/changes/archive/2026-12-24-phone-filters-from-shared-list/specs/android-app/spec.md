## MODIFIED Requirements

### Requirement: The swipe deck takes the Jobs page's filters

The swipe deck SHALL offer the Jobs page's filters, deal only matches that fit them, and keep them on the phone across launches. A filter that takes its choices from the server SHALL list the server's own. Salary SHALL offer only the pay units the picked job types are paid in, a minimum and a maximum. Any choice within a group SHALL match, and the groups SHALL combine.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Filters
- **THEN** the deck is dealt again with only remote matches, and says so when there are none

#### Scenario: Filters after a relaunch

- **WHEN** the applicant picked filters and opens the app again
- **THEN** the same filters are on and Clear all deals every match again

#### Scenario: One state

- **WHEN** the applicant picks a state under Location
- **THEN** the deck is dealt again with only matches in that state

#### Scenario: A minimum yearly pay

- **WHEN** the applicant picks Yearly and $80k+/yr under Salary
- **THEN** the deck is dealt again with only matches that list pay reaching it

#### Scenario: Hourly pay and a full-time job type

- **WHEN** the applicant picked an hourly minimum and then picks only Full-Time
- **THEN** the hourly minimum is dropped, as the Jobs page offers only yearly pay for full-time jobs

#### Scenario: Auto Apply Supported

- **WHEN** the applicant opens Filters, or the phone kept Auto Apply Supported from an earlier version of the app
- **THEN** no Auto Apply Supported choice is offered or kept, since every match the deck deals is one auto apply can fill

#### Scenario: A typed role

- **WHEN** the applicant types "C++ Developer" under Other Roles
- **THEN** the deck is dealt again with only matches for that role

### Requirement: An Android card names the posting's site

A card in the Android app SHALL name where the posting came from and the site its application link opens, in the website's words, and nothing when the server names no site it knows.

#### Scenario: A Greenhouse posting

- **WHEN** a match on Greenhouse came from the company's own job board
- **THEN** its card says "Company Job Board · Greenhouse" beside when it was posted

#### Scenario: A posting from a public list

- **WHEN** a match on Greenhouse came from Simplify's list
- **THEN** its card says "Simplify · Greenhouse"

## ADDED Requirements

### Requirement: The Android deck's filters come from the server's shared list

The app SHALL draw the filters the server's shared list has, in its order, and skip a kind it can't draw. The app SHALL use the last list it read, else the one it came with, when the server can't send it.

#### Scenario: A choice the website gained

- **WHEN** the server's list has a choice the app was built without
- **THEN** Filters offers it with no new version of the app

#### Scenario: A server with no list

- **WHEN** the server is older than the shared list
- **THEN** Filters offers the list the app came with
