## ADDED Requirements

### Requirement: I didn't submit this turns what was sent back into a draft
When the user says an application was not submitted after all, HireLoop SHALL keep the answers it recorded as a draft, not as what the application sent, so the real submit later records its own answers.

#### Scenario: Unsubmit, then the real submit
- **WHEN** the user presses I didn't submit this, then fills the form again and submits it
- **THEN** What You Sent shows the answers of the real submit
