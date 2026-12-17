## ADDED Requirements

### Requirement: A Jibe posting keeps the iCIMS form its list names

When a company's own job list names a direct iCIMS form for a posting, the scraper SHALL keep it as the posting's `form_url`: an https `icims.com` address only, and never an internal-employee site. The posting's `apply_url` SHALL NOT change.

#### Scenario: A list names the form

- **WHEN** a Jibe site's list names `https://acme.icims.com/jobs/123/login` for a posting
- **THEN** the posting keeps its careers-site `apply_url` and gains that `form_url`

#### Scenario: An internal site or another host

- **WHEN** the list names an `internal-` iCIMS site, an http address, or another host
- **THEN** the posting has no `form_url`

### Requirement: Auto Apply opens the form a posting's own list names

When a posting's `apply_url` is not on a hiring system the extension fills but its `form_url` is, the form Auto Apply opens SHALL be `form_url`. No posting or application SHALL be added for it.

#### Scenario: A posting on a careers site

- **WHEN** a posting's `apply_url` is on a company's careers site and its `form_url` is an iCIMS form
- **THEN** the posting is taken by Auto Apply and opens on that form, and the job list still has one posting

### Requirement: A page on that form is matched to its posting

The resume and ATS score lookup, saving or tracking a job by its link, and linking a cover letter SHALL match a page on a posting's `form_url`, with or without its `/login` step, to that posting.

#### Scenario: The applicant opens the form

- **WHEN** the applicant opens the iCIMS form of a listed posting
- **THEN** the lookup finds that posting for its resume and ATS score

#### Scenario: The applicant tracks the job from the form

- **WHEN** the applicant saves or tracks the job while on that form
- **THEN** the listed posting is saved, and no second posting is added
