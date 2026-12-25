## ADDED Requirements

### Requirement: Onboarding answers survive a reload
Onboarding SHALL keep the job preferences picked so far, and the questions left open with Not Sure Yet, for the browser tab until they are saved or the user signs out. It SHALL NOT keep work permission or sponsorship answers in the browser. The location and link boxes SHALL start with what the profile holds, and one the user empties SHALL be cleared there.

#### Scenario: A reload halfway
- **WHEN** the user picks Software Engineer, continues, and reloads the page
- **THEN** the same question is open and Software Engineer is still picked

#### Scenario: Another person signs in
- **WHEN** a user signs out halfway and someone else signs up in the same tab
- **THEN** onboarding opens blank

#### Scenario: A reload after the resume filled the profile
- **WHEN** an uploaded resume filled the location and links and the user reloads
- **THEN** the boxes show them
