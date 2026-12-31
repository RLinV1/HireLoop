## MODIFIED Requirements

### Requirement: A panel that matches no saved entry is left alone

When a filled Workday panel matches no saved entry and is not replaced (Workday's misread jobs become saved jobs), the extension SHALL change nothing in it, add no panel to that section, and report one "needs" result naming how many saved entries were not found.

#### Scenario: A job the applicant typed

- **WHEN** the applicant typed in a Work Experience panel whose company is not saved
- **THEN** the section is left as it is, and one result asks the applicant to check for missing entries

## ADDED Requirements

### Requirement: Workday's misread jobs become saved jobs

With Replace What the Site Filled In on, the extension SHALL turn each Work Experience panel that matches no saved job into the next saved job that has no panel. It SHALL clear the title, company, location and description Workday put there first, set "I currently work here" from the saved job, mark each box to check and name the job Workday had there. It SHALL leave alone a panel the applicant typed in, and a panel left over when every saved job has one.

#### Scenario: The employer is in the title and the company is another job's

- **WHEN** Workday filled "IntelHawk - Software Developer" at "Clearwater Analytics" and the saved job without a panel is Software Developer at IntelHawk
- **THEN** the panel holds the saved title, company, dates and bullets, and no location when none is saved

#### Scenario: Replacing is off

- **WHEN** the applicant turned off Replace What the Site Filled In
- **THEN** the panel keeps everything Workday put there
