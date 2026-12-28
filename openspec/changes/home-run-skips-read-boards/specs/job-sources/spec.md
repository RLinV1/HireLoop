## ADDED Requirements

### Requirement: The home run leaves out boards it just read

The command that reads Workday and iCIMS from a home computer SHALL leave out every board that computer read whole in the last 12 hours, and SHALL still send the jobs it found there.

#### Scenario: Two runs in a row
- **WHEN** a person runs the command again an hour after a run that read a board whole
- **THEN** that board is not asked again, and its jobs are still in what is sent
