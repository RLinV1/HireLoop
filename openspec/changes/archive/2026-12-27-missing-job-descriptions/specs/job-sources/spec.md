## ADDED Requirements

### Requirement: A job shows the description its employer publishes

HireLoop SHALL store the description of every open job from a board it can read, also when the job was kept because a public list named it. A round SHALL log how many pages of each hiring system gave no description.

#### Scenario: A job Jobright named
- **WHEN** Jobright names a job that is on its employer's Ashby, Lever or TikTok board under a title the board read drops
- **THEN** a later round reads that board's list and stores the job's description

#### Scenario: A SuccessFactors page with a language mark
- **WHEN** the description's tag also names its language
- **THEN** the description is stored

#### Scenario: A JazzHR page with no job data block
- **WHEN** the page shows the description but carries no JobPosting data
- **THEN** the description is read from the page

#### Scenario: Pages that stop giving a description
- **WHEN** pages of a hiring system are read and hold no description HireLoop can find
- **THEN** the log names the system and the number of pages
