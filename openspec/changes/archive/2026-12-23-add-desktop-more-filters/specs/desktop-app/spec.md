## MODIFIED Requirements

### Requirement: The desktop deck takes the Jobs page's filters

The desktop app's Swipe deck SHALL offer the Jobs page's Location, Role, Workplace, Job Type, Experience, Salary, Start Date and Sponsors Visas filters beside Date Posted, SHALL deal only matches that pass them, and SHALL remember the choice. Location, Role and Start Date SHALL list what the user's server lists, and a chosen value SHALL stay on screen to turn off even when the server no longer lists it.

#### Scenario: Remote only

- **WHEN** the applicant turns on Workplace: Remote
- **THEN** the deck is dealt again with only remote matches

#### Scenario: Nothing passes

- **WHEN** no match passes the filters
- **THEN** the deck says there are no more matches with these filters

#### Scenario: A place from the server's list

- **WHEN** the applicant opens Filters and picks a place the server lists
- **THEN** the deck is dealt again with only matches in that place

#### Scenario: A minimum pay that no longer fits

- **WHEN** a yearly minimum pay is on and the applicant picks only Internship, which is paid by the hour
- **THEN** the yearly minimum is dropped and Salary offers hourly presets only
