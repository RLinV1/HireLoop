## ADDED Requirements

### Requirement: Every saved entry gets one Workday panel

The extension SHALL match each filled Workday panel to a saved entry (work by company and job title, education by school, websites by address, ignoring case, punctuation and endings such as Inc), fill only its empty boxes, then add a panel for each saved entry with none, using an empty panel first.

#### Scenario: A saved draft of one job

- **WHEN** My Experience shows one filled panel for the first of two saved jobs
- **THEN** the panel keeps its values, its empty boxes are filled, and a panel is added for the second job

#### Scenario: A second fill

- **WHEN** every saved entry already has a panel and Fill is pressed again
- **THEN** no panel is added and no value changes

#### Scenario: An end date is already there

- **WHEN** a matched panel has an end date
- **THEN** "I currently work here" is not ticked

### Requirement: A panel that matches no saved entry is left alone

When a filled Workday panel matches no saved entry, the extension SHALL change nothing in it, add no panel to that section, and report one "needs" result naming how many saved entries were not found.

#### Scenario: A job the applicant typed

- **WHEN** a filled Work Experience panel names a company that is not saved
- **THEN** the section is left as it is, and one result asks the applicant to check for missing entries

### Requirement: The general fill never writes inside a Workday panel

The general fill SHALL NOT write to any element whose id starts a repeatable Workday panel (`workExperience-N--`, `education-N--`, `webAddress-N--`), including panels added or redrawn during the fill.

#### Scenario: A panel the applicant added

- **WHEN** the applicant presses Add Another and then Fill
- **THEN** the new panel gets the next saved entry that has no panel, and no copy of another job
