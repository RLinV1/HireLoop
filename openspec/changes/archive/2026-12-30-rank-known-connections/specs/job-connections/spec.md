## ADDED Requirements

### Requirement: People the applicant knows are ranked by the job
The people listed under People You Know SHALL be ordered by how their imported
job title relates to the job: recruiters first, then likely hiring leads, then
people with the same job or in the same field, then everyone else. Within a
group the newest connection SHALL come first. The order SHALL be applied before
the list is cut to 10. A related person SHALL show a short reason, and a guess
SHALL be worded as one.

#### Scenario: A recruiter connected long ago
- **WHEN** an applicant knows 12 newer account executives and one older recruiter at the company
- **THEN** the recruiter is listed first with the reason "Recruits for the company"

#### Scenario: A manager in the job's field
- **WHEN** the job is "Software Engineer Intern" and a known person is an "Engineering Manager"
- **THEN** the reason reads "May lead the team for this job"

#### Scenario: An unrelated job title
- **WHEN** a known person's job title does not relate to the job
- **THEN** they are listed after the related people with no reason
