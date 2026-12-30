## ADDED Requirements

### Requirement: A pick hint is not the question
When a choice group's own label only says how to pick ("Select all that apply"), the extension SHALL also read the question above it.

#### Scenario: The hint sits with the boxes
- **WHEN** "I identify my ethnicity as" stands above a fieldset whose legend is "Select all that apply" and the saved race is Asian
- **THEN** the Asian box is ticked

### Requirement: A saved decline the form does not offer
When the applicant saved that they decline and a select, radio group, button group or checkbox group has no such option, a fill SHALL tick nothing. It SHALL leave an optional question unmarked and list a required one under Needs you.

#### Scenario: Optional ethnicity boxes with no decline option
- **WHEN** the saved race is declined and an optional ethnicity question lists only races
- **THEN** it stays blank with no red outline

#### Scenario: The same question, required
- **WHEN** the form requires an answer
- **THEN** it is listed under Needs you
