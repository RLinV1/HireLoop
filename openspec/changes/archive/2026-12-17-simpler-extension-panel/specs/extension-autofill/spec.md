## ADDED Requirements

### Requirement: One screen and one big Fill button

The side panel SHALL show the review layout as its main screen, with one full-width button pinned at its bottom: Fill before a fill, Fill again after. While a fill runs the button SHALL be disabled and read Filling…. The review SHALL have no End review button.

#### Scenario: Before a fill
- **WHEN** a job page is open and nothing was filled
- **THEN** the panel shows the job, the counts at 0 and one button reading Fill, and the page is unchanged

#### Scenario: While filling
- **WHEN** a fill runs, including a Workday step that fills itself
- **THEN** the same button is disabled and reads Filling…, then reads Fill again, also when the fill fails

#### Scenario: Settings
- **WHEN** the user opens Settings
- **THEN** it holds the Track, Autofill button and Auto Apply checkboxes, and unticking Auto Apply gives back the job-site permission but not the server's
