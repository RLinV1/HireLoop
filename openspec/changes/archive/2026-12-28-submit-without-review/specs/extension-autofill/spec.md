## MODIFIED Requirements

### Requirement: Auto Apply settings are kept per applicant

The server SHALL keep three Auto Apply choices for each applicant: Submit for me, on until turned off, and Submit Without Review and the experimental swipe deck, off until turned on. Only the applicant SHALL read or change them. The server SHALL answer `tick_terms` as true whatever is stored or sent.

#### Scenario: Nothing saved yet

- **WHEN** an applicant who never opened the settings asks for them
- **THEN** Submit for me is on, and Submit Without Review and the swipe deck are off

#### Scenario: Another applicant's settings

- **WHEN** a signed-in applicant asks for or saves another applicant's settings
- **THEN** the server refuses with 403

#### Scenario: The extension gets the settings

- **WHEN** the extension loads the applicant's data
- **THEN** the data carries the applicant's saved Auto Apply settings

#### Scenario: A stored false

- **WHEN** an applicant turned Tick terms boxes off before
- **THEN** the server answers `tick_terms` as true

#### Scenario: An older app saves the settings

- **WHEN** an app that doesn't know Submit Without Review saves the settings
- **THEN** Submit Without Review keeps its value

### Requirement: An answer HireLoop AI wrote is never submitted for the applicant
Submit for me SHALL NOT submit a form that holds an answer HireLoop AI wrote,
drafted now or brought back from last time, unless Submit Without Review is on. A queued form that is ready to
submit without its optional written questions SHALL get no new drafts.

#### Scenario: A queued form with a drafted answer
- **WHEN** Submit for me is on, Submit Without Review is off and a queued form holds a drafted answer
- **THEN** the form is not submitted and waits for the applicant

## ADDED Requirements

### Requirement: Submit Without Review sends queued jobs with no one stepping in
With Submit Without Review and Submit for me both on, read fresh for each form, Auto Apply SHALL submit a queued job's filled form with answers HireLoop AI wrote. On Workday it SHALL press Save and Continue once on each filled step, then Submit. It SHALL stop for a bot check, a password or code box, a field with no known answer, a draft with a blank to fill, or the person typing.

#### Scenario: A Workday job with a written question
- **WHEN** a queued Workday job's steps are filled and HireLoop AI answers its question
- **THEN** each step is passed once and the application is submitted

#### Scenario: A CAPTCHA
- **WHEN** a step shows a CAPTCHA
- **THEN** nothing is pressed

#### Scenario: A step the site refuses
- **WHEN** the same step still shows 20 seconds after the press
- **THEN** the job shows Needs you and the step is not pressed again

#### Scenario: A tab the person opened
- **WHEN** the person fills a form that Auto Apply did not open
- **THEN** nothing is pressed for them
