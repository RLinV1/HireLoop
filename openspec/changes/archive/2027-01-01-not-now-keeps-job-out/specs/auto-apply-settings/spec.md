## MODIFIED Requirements

### Requirement: Auto Apply asks once before it runs
Auto Apply SHALL be off for every applicant until they allow it. The first time they queue or start a job on the website, or turn Auto Apply on in Settings, HireLoop SHALL say how it works and list what they allow: creating accounts, signing in, agreeing to a site's terms, answers HireLoop AI writes and submitting without review. It SHALL say that sites that email a code need Fill Verification Codes From Gmail.

#### Scenario: The first job
- **WHEN** an applicant who never agreed presses Auto Apply on a job
- **THEN** the question opens, and the job is queued only when they agree

#### Scenario: Not now
- **WHEN** they press Not Now
- **THEN** the job is not queued, its button still says Auto Apply, and nothing runs

#### Scenario: Jobs queued before
- **WHEN** jobs are in the queue and Auto Apply is off
- **THEN** they wait, and a notice over the queue offers Turn On Auto Apply
