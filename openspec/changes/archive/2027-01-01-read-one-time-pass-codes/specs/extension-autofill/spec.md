## ADDED Requirements

### Requirement: A pass code is a verification code
HireLoop SHALL read a code an email calls a "pass code", in one word or two, and SHALL know a box with that label as a code box.

#### Scenario: Oracle's identity check
- **WHEN** a tracked company's email says "using the one-time pass code: 482913" and the person presses the envelope
- **THEN** the code is found
