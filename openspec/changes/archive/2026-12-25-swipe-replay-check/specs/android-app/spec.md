## ADDED Requirements

### Requirement: A saved swipe never overrides a later change
Before it sends a swipe saved from before the app was killed, the Android app SHALL read whether the job has an application by now. When it has one, the app SHALL leave that application as it is and send nothing.

#### Scenario: Changed on the website since
- **WHEN** a right swipe never landed before the app was killed, and the applicant marked that job applied on the website before opening the app again
- **THEN** the job stays applied and the app says so

#### Scenario: The swipe had landed
- **WHEN** the server had taken the swipe but the app was killed before it heard
- **THEN** the job keeps its stage and Undo is offered for it
