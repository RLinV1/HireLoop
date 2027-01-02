## ADDED Requirements

### Requirement: Software Jobs questions are dropdowns
Each Software Jobs question SHALL be a dropdown with Not Answered, Yes and No, showing Not Answered until the user picks. Picking Not Answered SHALL clear the saved answer.

#### Scenario: Clear an answer
- **WHEN** the user changes a saved Yes to Not Answered and saves
- **THEN** HireLoop holds no answer, and leaves that question on forms to them
