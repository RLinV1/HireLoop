## MODIFIED Requirements

### Requirement: Workday follows the answers saved for it
A fill on any site SHALL answer No to "Have you worked here before?", marked to check, only when the applicant picked No on My Profile; otherwise it SHALL stay blank. On Workday, skills SHALL be filled in until the applicant picks No. The panel's Settings SHALL link to these answers and hold no switch for them.

#### Scenario: Another site
- **WHEN** the applicant picked No and an Eightfold form asks "Are you a previous Employee of PayPal or any of its subsidiaries?"
- **THEN** it is answered No and marked to check

#### Scenario: Worked here before, never answered
- **WHEN** a Workday form asks "Have you worked here before?" and the applicant saved no choice
- **THEN** nothing is picked, the panel lists the question under Needs You as needing their input, and Auto Apply does not submit the form

#### Scenario: Ask Me Each Time picked, or only an older panel's switch
- **WHEN** the applicant picked Ask Me Each Time, or saved no choice and an older version's panel kept its switch on
- **THEN** the question is left blank and listed under Needs You, required or not

#### Scenario: No picked
- **WHEN** the applicant picked No for it on My Profile and the company is not in their experience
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

#### Scenario: Asked as an employee ID
- **WHEN** a Workday form asks "Have you ever been issued a Cisco Employee ID or Cisco email address?" and the applicant picked No
- **THEN** it is answered No and marked to check, and the applicant's email is not tried as the answer

## ADDED Requirements

### Requirement: A conflict question wider than the saved fact takes only a No

When a question asks about more people or cases than the applicant's saved screener fact, such as their spouse's business interests or a close friend in government, Fill SHALL answer No when the saved fact is No or none, and mark it to check. It SHALL leave the question when the saved fact is Yes or unanswered.

#### Scenario: Saved No

- **WHEN** Outside Work is No and the form asks whether the applicant or their spouse has a business interest in a competitor
- **THEN** No is picked and marked to check

#### Scenario: Saved Yes

- **WHEN** Outside Work is Yes and the same question is asked
- **THEN** it is left for the applicant

### Requirement: A required nondisclosure agreement is accepted

With Tick Agreement Boxes for Me on, Fill SHALL tick a nondisclosure agreement the form requires and mark it to check. It SHALL leave an optional one, and any box that also asks for a non-compete or arbitration.

#### Scenario: PayPal's box

- **WHEN** a required box says "Yes, I acknowledge and agree to abide by the terms of this Nondisclosure Agreement."
- **THEN** it is ticked and marked to check

### Requirement: An Eightfold application is a job

The panel SHALL show the job's title on an Eightfold application page, and Fill SHALL pick a date in a box with its own calendar by clicking that day, never by pressing a key, and leave the box for the applicant when the date does not stay.

#### Scenario: PayPal's application page

- **WHEN** the applicant opens PayPal's Eightfold application for Software Engineer, iOS
- **THEN** the panel shows that title, not "Open a job to fill it."
