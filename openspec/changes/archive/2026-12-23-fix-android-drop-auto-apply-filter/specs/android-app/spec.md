## MODIFIED Requirements

### Requirement: The swipe deck takes the Jobs page's filters

The swipe deck SHALL offer the Jobs page's Location, Role, Workplace, Job Type, Experience, Salary, Start Date and Visa choices, deal only matches that fit them, and keep them on the phone across launches. Location, Role and Start Date SHALL list the server's own choices. Salary SHALL offer only the pay units the picked job types are paid in. Any choice within a group SHALL match, and the groups SHALL combine.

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
