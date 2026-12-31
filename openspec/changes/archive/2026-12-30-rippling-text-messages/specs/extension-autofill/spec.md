## ADDED Requirements

### Requirement: Drawn radio buttons are read by what people see
The extension SHALL read a radio input the page hides as a question when a visible element with the radio role holds it, and SHALL use that element's words as the answer's label. It SHALL skip the question when that element is hidden too.

#### Scenario: A saved No on Rippling's text message question
- **WHEN** the person saved No to text messages and fills a Rippling form whose radio inputs are hidden inside drawn radio buttons
- **THEN** "No - I do not consent to receiving text messages" is chosen

#### Scenario: The drawn buttons are hidden
- **WHEN** the page hides the drawn radio buttons as well
- **THEN** the question is not filled or listed
