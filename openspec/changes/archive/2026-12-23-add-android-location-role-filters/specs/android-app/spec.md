## MODIFIED Requirements

### Requirement: The swipe deck takes the Jobs page's filters

The swipe deck SHALL offer the Jobs page's Location, Role, Workplace, Job Type, Experience and Visa choices, deal only matches that fit them, and keep them on the phone across launches. Location and Role SHALL list the server's own choices. Any choice within a group SHALL match, and the groups SHALL combine.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Filters
- **THEN** the deck is dealt again with only remote matches, and says so when there are none

#### Scenario: Filters after a relaunch

- **WHEN** the applicant picked filters and opens the app again
- **THEN** the same filters are on and Clear all deals every match again

#### Scenario: One state

- **WHEN** the applicant picks a state under Location
- **THEN** the deck is dealt again with only matches in that state
