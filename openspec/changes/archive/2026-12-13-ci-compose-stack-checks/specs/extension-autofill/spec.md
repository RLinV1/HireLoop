## ADDED Requirements

### Requirement: A graduation year or month list is filled wherever it stands

The extension SHALL fill a field labelled "Graduation year" (a list or a box) or "Graduation month" (a list) from the applicant's graduation date whether or not it sits under an Education heading. Only the words "End date" need an Education heading, since a past job uses them too.

#### Scenario: A graduation year list on its own

- **WHEN** a page asks "Graduation year" in a list of years with no Education heading, and the graduation date is May 2027
- **THEN** the list gets 2027

### Requirement: A Workday step the applicant filled is not filled again on its own

Once the applicant has pressed Fill on a Workday step, the extension SHALL NOT fill that same step again by itself; it fills each later step when the applicant reaches it.

#### Scenario: Fill, then Save and Continue

- **WHEN** the applicant presses Fill on Self Identify and then presses Save and Continue
- **THEN** the extension filled Self Identify once, marked its signature date to check, and touches no field of the next step until that step is drawn
