## ADDED Requirements

### Requirement: A box that waits for Claude says so
While a question waits for the applicant's Claude, its note SHALL say that it waits and what to say, and SHALL offer an Open Claude link. The link SHALL open only when the applicant presses it and SHALL carry only the phrase, with no referrer.

#### Scenario: Claude is the writer
- **WHEN** a fill sends a form's questions to Claude
- **THEN** each note says it waits for Claude and links to a new Claude chat with "Answer my HireLoop questions" in its box

#### Scenario: The answer arrives
- **WHEN** Claude saves the answer
- **THEN** the note says HireLoop AI wrote it and the link is gone
