## ADDED Requirements

### Requirement: A job its employer closed is closed
Each round SHALL ask a share of the open jobs' own pages whether they closed, tracked jobs first, following robots.txt and never opening a private address. Only a clear answer SHALL close a job: not found, a hiring system's marked error page, or absence from Dover's list of open jobs. A public list SHALL NOT open such a job again; its own page or its board SHALL. `JOBS_CLOSED_CHECK=0` SHALL turn this off.

#### Scenario: A list names a closed job
- **WHEN** a list still names a job whose page answers "not found"
- **THEN** the job closes and the next list read leaves it closed

#### Scenario: A site refuses or is down
- **WHEN** a job's site answers with a refusal or an error, or calls most of its jobs closed
- **THEN** no job on it closes

#### Scenario: The page is back
- **WHEN** a job closed this way has its page again at a later check
- **THEN** the job is open again
