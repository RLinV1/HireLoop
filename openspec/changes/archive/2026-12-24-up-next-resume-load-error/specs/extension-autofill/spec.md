## ADDED Requirements

### Requirement: Up Next says when the resume lists didn't load

When the built or uploaded resume list fails to load, Up Next SHALL NOT show Choose Resume for a queued job whose resume depends on that list. It SHALL show the row's resume as not loaded and a notice over the queue that the tailored or default resume still goes out, with Try Again.

#### Scenario: The built resume list fails to load

- **WHEN** the student opens Auto Apply and the built resume list fails to load, for a job with no picked resume
- **THEN** that job's row says Not Loaded, not Choose Resume, and a notice over Up Next says the resumes aren't loading

#### Scenario: A loaded default built resume while uploads fail

- **WHEN** the upload list fails to load but the built list holds a default resume
- **THEN** each job with no picked resume shows that default resume, and no notice shows
