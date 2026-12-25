## MODIFIED Requirements

### Requirement: A drafted answer fits its box
When a box's maxlength is less than a usual draft, the extension SHALL ask for an answer of at most that many characters. It SHALL cut a drafted answer still longer than the maxlength at the last whole sentence that fits, else the last whole word, and SHALL say under the box that it was shortened to fit that many characters.

#### Scenario: A short box
- **WHEN** a drafted answer has three sentences and only the first two fit the box's maxlength
- **THEN** the box gets the first two sentences, and the note under it says the answer was shortened

#### Scenario: A very small box
- **WHEN** the applicant asks for a draft in a box that takes 50 characters
- **THEN** the writer is asked for at most 50 characters
