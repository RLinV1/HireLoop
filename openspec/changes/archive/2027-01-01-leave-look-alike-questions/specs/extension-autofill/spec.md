## ADDED Requirements

### Requirement: A question that only looks like a saved fact is left
Fill SHALL NOT answer a question with one of the applicant's facts when its words, or the heading above it, make it about something else: where they were born, a licence or passport, an employer's or school's contact details, a past address, another person, a length of time or a place they want to work. Such a question SHALL be left to the applicant, or drafted when it is a written question.

#### Scenario: Country of birth
- **WHEN** a form asks for "Country" and for "Country of birth"
- **THEN** the home country goes in the first and the second is left empty

#### Scenario: An employer's phone
- **WHEN** a required box asks for "Employer phone number"
- **THEN** it is left for the applicant and never gets their own number

#### Scenario: A plain question under another heading
- **WHEN** a box says only "City" under the heading "Employment History"
- **THEN** it is left empty
