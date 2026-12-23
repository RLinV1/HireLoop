## ADDED Requirements

### Requirement: The desktop deck takes the Jobs page's filters

The desktop app's Swipe deck SHALL offer the Jobs page's Workplace, Job Type, Experience and Sponsors Visas filters beside Date Posted, SHALL deal only matches that pass them, and SHALL remember the choice.

#### Scenario: Remote only

- **WHEN** the applicant turns on Workplace: Remote
- **THEN** the deck is dealt again with only remote matches

#### Scenario: Nothing passes

- **WHEN** no match passes the filters
- **THEN** the deck says there are no more matches with these filters
