## ADDED Requirements

### Requirement: Saved entries replace what Workday read into their panels
In a Workday Work Experience or Education panel that matches a saved entry, the extension SHALL replace a title, company, location, date, description, degree, major or GPA that differs from the saved one, mark it to check and name what was there. It SHALL NOT replace text the applicant typed, a list or search box they opened, or anything when Replace What the Site Filled In is off. When the applicant returns to a step already filled, the automatic fill SHALL replace nothing.

#### Scenario: Bullets read badly from the resume
- **WHEN** Workday put its own text in Role Description of a job the applicant saved, and HireLoop fills the step
- **THEN** the saved bullets replace it and the panel says what Workday had put there

#### Scenario: The applicant's own bullets
- **WHEN** the applicant typed in Role Description and presses Fill again
- **THEN** their words stay

#### Scenario: Going back a step
- **WHEN** the applicant returns to My Experience after HireLoop filled it
- **THEN** the automatic fill changes no filled box

## MODIFIED Requirements

### Requirement: Every saved entry gets one Workday panel

The extension SHALL match each filled Workday panel to a saved entry (work by company and job title, or by company and start month when only one unmatched saved job fits; education by school; websites by address; ignoring case, punctuation and endings such as Inc), fill its empty boxes, then add a panel for each saved entry with none, using an empty panel first.

#### Scenario: A saved draft of one job

- **WHEN** My Experience shows one filled panel for the first of two saved jobs
- **THEN** the panel stays the first job's, its empty boxes are filled, and a panel is added for the second job

#### Scenario: A second fill

- **WHEN** every saved entry already has a panel and Fill is pressed again
- **THEN** no panel is added and no value changes

#### Scenario: An end date is already there

- **WHEN** a matched panel has an end date
- **THEN** "I currently work here" is not ticked

### Requirement: Saved answers replace a site's guesses
When a box, list or choice already holds something other than the saved answer, the extension SHALL write the saved answer over it, mark it to check and name what the site had put there. It SHALL NOT replace what the applicant typed or picked since the extension started on the page, a job or school entry (except in a Workday panel that matches a saved entry), or anything it has no saved answer for.

#### Scenario: A site reads the resume wrongly
- **WHEN** a site's resume importer writes the wrong first name
- **THEN** the saved first name replaces it and the panel says what was there

#### Scenario: The applicant's own words
- **WHEN** the applicant types a different last name and presses Fill again
- **THEN** their words stay

#### Scenario: A second job
- **WHEN** a job entry the site made holds another company
- **THEN** it stays as it is
