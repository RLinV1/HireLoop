## MODIFIED Requirements

### Requirement: Workday has its own settings
On Workday, a fill SHALL follow the two Workday answers saved on My Profile, each done until the applicant picks No. The first SHALL answer No to "Have you worked here before?", marked to check, unless the company is in the applicant's experience. With the second off, the Skills box SHALL be left alone. With no answer saved, a switch turned off in an older version's panel SHALL still count. The panel's Settings SHALL link to these answers and hold no switch for them.

#### Scenario: Another site
- **WHEN** the applicant fills a form that is not on Workday
- **THEN** neither answer is used

#### Scenario: A company the applicant worked for
- **WHEN** the question names a company in the applicant's experience
- **THEN** it is left for the applicant

#### Scenario: Skills turned off
- **WHEN** the saved answer to filling in skills is No and the applicant presses Fill on Workday
- **THEN** nothing is searched or added in the Skills box

#### Scenario: Turned off before the switches moved
- **WHEN** a switch was off in the panel and no answer is saved on My Profile
- **THEN** it stays off until the applicant picks Yes there

## ADDED Requirements

### Requirement: The panel links each answer to where it is changed
After a fill, each question the panel lists that has a saved answer on the website SHALL show an Edit link that opens, in a new tab, the part of the website where that answer is changed. Contact details and written questions SHALL NOT have one.

#### Scenario: Worked here before
- **WHEN** HireLoop answered No to "Have you worked here before?" on Workday and the applicant presses Edit beside it
- **THEN** My Profile opens at Application Answers with the Workday row open
