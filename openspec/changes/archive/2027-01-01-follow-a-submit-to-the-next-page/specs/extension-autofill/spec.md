## ADDED Requirements

### Requirement: An unconfirmed submit is never sent twice
After Auto Apply presses Submit, a job no page confirms within 30 seconds SHALL show Needs you with the reason `submit_unsure`, also when the submit loaded another page. The extension SHALL record the press before it presses, SHALL NOT press when it cannot, and SHALL NOT press Submit for that job again, in any tab or after Chrome restarts, until the site confirms it.

#### Scenario: A thank-you page with unknown words
- **WHEN** Auto Apply presses Submit and the next page says only "We will be in touch"
- **THEN** the job shows Needs you and says to look for a confirmation before submitting again
- **AND** the next Auto Apply run does not open it

#### Scenario: The job is opened again
- **WHEN** the person opens such a job again and its form is filled
- **THEN** HireLoop leaves Submit to the person

#### Scenario: Words about another application
- **WHEN** a page says "If you've applied in the last 6 months, please wait"
- **THEN** it does not count as a confirmation
