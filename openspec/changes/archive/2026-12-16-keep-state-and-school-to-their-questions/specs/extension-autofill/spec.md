## MODIFIED Requirements

### Requirement: A question that only looks like a saved answer is left blank

The extension SHALL leave a school, grade, degree, graduation, state or location box blank when its question asks something other than the saved fact, and SHALL NOT type into a search box. A school's major SHALL get the field of study, and a school's minor SHALL stay blank.

#### Scenario: Graduate GPA

- **WHEN** a form asks for "GPA (Graduate)" or "GPA (Doctorate)"
- **THEN** the extension leaves it blank and does not use the undergraduate GPA

#### Scenario: A preferred location

- **WHEN** a form asks for a preferred or desired location, or the office the applicant is applying to
- **THEN** the extension does not fill the applicant's own city

#### Scenario: State used as a verb

- **WHEN** a form asks "please state the month and year of expiry", or "What is your hometown? (District/State)"
- **THEN** the extension leaves the box blank and does not use the applicant's state

#### Scenario: A school's major and minor

- **WHEN** a form asks for "School Major:" and "School Minor:"
- **THEN** the major gets the field of study, not the school's name, and the minor stays blank
