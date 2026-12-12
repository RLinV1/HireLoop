## ADDED Requirements

### Requirement: Profile answer sections open collapsed
My Profile SHALL show the Work Authorization card closed, with its answered
count, and SHALL show each Application Answers group as a closed row with
its name and whether it is answered. A click SHALL open that card or group
to change its answers. Answers changed but not saved SHALL be kept when a
group is closed again.

#### Scenario: Open the profile
- **WHEN** the user opens My Profile
- **THEN** Work Authorization shows its heading and "N of M answered" with no pickers, and each Application Answers group shows as one row

#### Scenario: Fix one answer
- **WHEN** the user clicks the Start Window row and changes Earliest Start
- **THEN** the Start Window fields open, and Save sends the new date even after the row is closed again
