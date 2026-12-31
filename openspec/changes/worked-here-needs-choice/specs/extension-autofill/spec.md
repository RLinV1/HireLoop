## MODIFIED Requirements

### Requirement: Workday has its own settings
On Workday, a fill SHALL follow the two Workday answers saved on My Profile. It SHALL answer No to "Have you worked here before?", marked to check, only when the applicant picked Answer No there and the company is not in their experience. With no choice saved, or Leave It for Me picked, the question SHALL stay blank and be listed under Needs You, required or not, and a switch kept by an older version's panel SHALL NOT count for it. Skills SHALL be filled in until the applicant picks No; with no answer saved, a skills switch turned off in an older version's panel SHALL still count. The panel's Settings SHALL link to these answers and hold no switch for them.

#### Scenario: Another site
- **WHEN** the applicant fills a form that is not on Workday
- **THEN** neither answer is used

#### Scenario: Worked here before, never answered
- **WHEN** a Workday form asks "Have you worked here before?" and the applicant saved no choice
- **THEN** nothing is picked, the panel lists the question under Needs You as needing their input, and Auto Apply does not submit the form

#### Scenario: Answer No picked
- **WHEN** the applicant picked Answer No on My Profile and the company is not in their experience
- **THEN** the question is answered No and marked to check

#### Scenario: Work done as a contractor or temporary worker
- **WHEN** the question asks whether they did work for the company before as a contractor or temporary worker
- **THEN** it follows the same choice

#### Scenario: A company the applicant worked for
- **WHEN** the question names a company in the applicant's experience
- **THEN** it is left for the applicant

#### Scenario: Skills never answered
- **WHEN** no answer to filling in skills is saved and the applicant presses Fill on Workday
- **THEN** the saved skills are filled in

#### Scenario: Skills turned off
- **WHEN** the saved answer to filling in skills is No and the applicant presses Fill on Workday
- **THEN** nothing is searched or added in the Skills box

#### Scenario: Turned off before the switches moved
- **WHEN** the skills switch was off in the panel and no answer is saved on My Profile
- **THEN** skills stay off until the applicant picks Yes there
