## ADDED Requirements

### Requirement: A GPA drawn with a gap is read whole
The resume reading SHALL read a GPA and its scale as written when the PDF sets the parts of the number slightly apart.

#### Scenario: The decimals sit apart
- **WHEN** the user uploads a PDF that draws "GPA: 3.45/4.00" with a small gap after "3."
- **THEN** the reading shows a GPA of 3.45 out of 4.00
