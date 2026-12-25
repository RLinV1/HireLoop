## ADDED Requirements

### Requirement: A queued job can be started from its own row

The Auto Apply page SHALL give each queued job whose posting is open a Start Applying button in its row and in its row menu. It SHALL open that job alone through the extension, as picking the row and pressing Auto Apply does.

#### Scenario: Starting one job

- **WHEN** the user presses Start Applying on a queued job
- **THEN** the extension opens that job's form in a background tab and the row shows Filling

#### Scenario: The extension is missing

- **WHEN** the user presses Start Applying without the extension
- **THEN** the page says to install it and the job stays queued

#### Scenario: A closed posting

- **WHEN** a queued job's posting has closed
- **THEN** its row and menu offer no Start Applying
