## ADDED Requirements

### Requirement: Applied here before follows the saved No and the tracker
When the applicant saved No to "Have you worked here before?", a fill SHALL answer No to a question that only asks whether they applied to the form's own company before, marked to check, when their tracker holds no application to it. It SHALL leave the question blank when the tracker holds one, when the company is not known, or when the question asks more.

#### Scenario: No earlier application
- **WHEN** a Ryan form asks "Have you ever applied for a position at a Ryan entity?" and the tracker has no application to Ryan
- **THEN** the answer is No, marked to check

#### Scenario: Applied before
- **WHEN** the tracker has an application to that company
- **THEN** the question is left for the applicant, who is told why

#### Scenario: A wider question
- **WHEN** the question is "Have you ever applied or interviewed at Ryan?"
- **THEN** it is left for the applicant

### Requirement: LinkedIn links are written in full
The extension SHALL write a saved linkedin.com link as `https://www.linkedin.com/...`, and SHALL replace the same link in a shorter form when the site marks it as wrong.

#### Scenario: A site that wants www
- **WHEN** a Workday form refuses `https://linkedin.com/in/sam`
- **THEN** the next Fill writes `https://www.linkedin.com/in/sam`
