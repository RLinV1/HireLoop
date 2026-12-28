## ADDED Requirements

### Requirement: An Eightfold form is matched to its posting
HireLoop SHALL treat two Eightfold addresses as one job when their host and job id are the same, whether the id is in the path (`/careers/job/<id>`) or the query (`/careers/apply?pid=<id>`, `/careers?pid=<id>`). This applies to saving or tracking a job by its link, the resume and ATS score lookup, and the import of scraped jobs. An address that names another id or host SHALL NOT match.

#### Scenario: The applicant submits the form of a listed job
- **WHEN** a job is listed at `https://acme.eightfold.ai/careers/job/996478597866` and the applicant submits `https://acme.eightfold.ai/careers/apply?pid=996478597866`
- **THEN** the listed job is tracked, and no second job is added

#### Scenario: The same id at another company
- **WHEN** the form is on `https://other.eightfold.ai` with the same id
- **THEN** it is not the listed job
