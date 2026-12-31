## ADDED Requirements

### Requirement: Admins merge picked jobs

With 2 to 11 applications picked in the Tracker, an admin SHALL have Merge Duplicates, which asks which job to keep and deletes the others for everyone, as the Admin page does. Other users SHALL NOT see it.

#### Scenario: Two copies are merged

- **WHEN** an admin picks two rows, presses Merge Duplicates and chooses one
- **THEN** the Tracker shows one application, for the chosen job
