## ADDED Requirements

### Requirement: Required questions are found by their label's class
The extension SHALL treat a question as required when its own label carries a
`required` class, also one with a generated suffix, and SHALL NOT do so for a
class on the form or on another question.

#### Scenario: Ashby marks a question with a class
- **WHEN** an empty question's label has the class `_required_f7cvd_91`
- **THEN** the review lists that question as needing the applicant

#### Scenario: An optional question beside a required one
- **WHEN** only the first of two questions has a label with a `required` class
- **THEN** the second question is not treated as required

### Requirement: A Yes/No button pair is one question
The extension SHALL read a pair of Yes and No buttons that comes with a hidden
checkbox as one question with two choices.

#### Scenario: Ashby's Yes/No question
- **WHEN** a form asks a question with Yes and No buttons and a hidden checkbox
- **THEN** the review shows one question, and a saved answer presses one button once

### Requirement: The job title is never the company's name
The extension SHALL NOT take the company's name, with or without a legal or
business suffix, as the job title.

#### Scenario: A Lever page titled with the fuller company name
- **WHEN** the page title is "Palantir Technologies - Backend Software Engineer"
- **THEN** the job title is "Backend Software Engineer"
