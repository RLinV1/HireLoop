## ADDED Requirements

### Requirement: The demo video follows one application from start to end
The demo video SHALL show a resume uploaded and tailored to a real posting,
Auto Apply opening real applications that the extension fills, a written
question drafted by HireLoop AI, and the Tracker showing the jobs In
Progress. It SHALL say on screen that the applicant is made up, and no data
SHALL be sent to a job site while recording.

#### Scenario: The Auto Apply part of the video
- **WHEN** the video reaches Auto Apply
- **THEN** it shows real postings being filled in tabs and one filled form left for the user to submit

#### Scenario: The end of the story
- **WHEN** the video reaches the Tracker
- **THEN** the filled jobs show In Progress, not Applied
