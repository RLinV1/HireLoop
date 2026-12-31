## ADDED Requirements

### Requirement: Application Answers asks about text messages
The Application Answers card SHALL ask whether the user agrees to text messages about their applications, with Yes and No and neither picked until the user picks one. None of These Apply SHALL NOT answer it.

#### Scenario: Save an answer
- **WHEN** the user opens Text Messages, picks No and presses Save
- **THEN** the group shows Answered, and the extension uses the No on forms
