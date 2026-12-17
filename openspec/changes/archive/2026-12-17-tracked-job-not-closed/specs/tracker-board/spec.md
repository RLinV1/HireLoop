## ADDED Requirements

### Requirement: A job with no description is not called closed

The application page's Overview tab SHALL say the posting has closed only when the tracker knows it closed. A job that has no description and was never known closed SHALL say HireLoop doesn't have its description and link to the posting.

#### Scenario: Tracked job with no description

- **WHEN** the user opens the application of a job the extension tracked, whose posting is open
- **THEN** the Overview tab says HireLoop doesn't have the description, with a link to open the posting, and the header status is Open

#### Scenario: Closed posting

- **WHEN** the tracker marks the posting closed
- **THEN** the Overview tab says the posting has closed
