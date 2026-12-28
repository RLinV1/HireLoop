## ADDED Requirements

### Requirement: A connected extension answers for the applicant
When the HireLoop extension is installed and signed in, Apply Now, Apply Manually and Tailor's Open Application SHALL NOT ask "Did You Apply?". The job SHALL go In Progress, and the page SHALL say so when the extension marks it applied. The applicant SHALL still be able to mark it by hand.

#### Scenario: Apply Now with the extension
- **WHEN** an applicant whose extension is signed in presses Apply Now
- **THEN** the posting opens, the job is In Progress and no popup asks anything

#### Scenario: No extension
- **WHEN** the extension is missing or signed out
- **THEN** "Did You Apply?" opens behind the posting as before
