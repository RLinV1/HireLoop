## ADDED Requirements

### Requirement: Any employer means no sponsorship
The extension SHALL answer a question that asks whether the applicant may work for any employer, or without restriction, with Yes only when they are authorized to work and need no sponsorship, and with No when they need sponsorship. When either answer is missing it SHALL leave the question to the applicant.

#### Scenario: A student who needs sponsorship
- **WHEN** a form asks "Are you legally authorized to work in the U.S. for any employer without restriction?" and the profile says authorized, with sponsorship needed
- **THEN** the extension answers No
