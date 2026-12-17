## ADDED Requirements

### Requirement: A reference's or emergency contact's block is left blank

The extension SHALL leave the name, email, phone, employer and title boxes of a block about a reference or an emergency contact for the applicant. It SHALL find the block by its section heading, or by a Relationship box in it, and SHALL say the box is about someone else.

#### Scenario: A reference block with no heading

- **WHEN** a form has the applicant's own details, then two blocks of first name, last name, email, phone, employer, title and Relationship
- **THEN** the applicant's details are filled once, and both blocks are left blank

#### Scenario: A section of references

- **WHEN** boxes sit under the heading "Professional References" or "Emergency Contact"
- **THEN** the extension leaves them blank, but fills "First name" under "Personal information"

#### Scenario: A phone after an emergency contact's name

- **WHEN** a phone box follows a box for an emergency contact's name and the applicant's own phone was already asked
- **THEN** that phone box is left blank

#### Scenario: References on a step of their own
- **WHEN** a step has no heading and only blocks of name, email, phone and Relationship
- **THEN** every box is left for the applicant, the first block's too

### Requirement: A repeated job or school question is filled once

When a form repeats the same job or school question, the extension SHALL fill only the first with the saved job or school, and SHALL leave the later ones for the applicant.

#### Scenario: Two school blocks

- **WHEN** a form asks School and Degree twice, with an Employer Name after each
- **THEN** the first school, degree and employer are filled and the second set is left for the applicant

### Requirement: A degree's final grade is not whether the degree was earned

The extension SHALL NOT answer a question about a degree's final grade or overall mark with the applicant's completed degree. It SHALL leave it as a written question.

#### Scenario: A final grade in points

- **WHEN** a form asks for the final grade, in points, of the applicant's bachelor's degree
- **THEN** the extension treats it as a written question and fills no degree
