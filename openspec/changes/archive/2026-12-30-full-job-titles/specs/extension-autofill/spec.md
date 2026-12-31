## MODIFIED Requirements

### Requirement: The job title is never the company's name
The extension SHALL NOT take the company's name, with or without a legal or
business suffix, as the job title. A title read from the
page's own title SHALL keep the parts after a dash, except the company's name
and words such as Careers.

#### Scenario: A Lever page titled with the fuller company name
- **WHEN** the page title is "Palantir Technologies - Backend Software Engineer"
- **THEN** the job title is "Backend Software Engineer"

#### Scenario: A title with a dash in it
- **WHEN** the page's title is "Software Engineer - December 2026 Graduates @ Meow" and no heading names the job
- **THEN** the job title is "Software Engineer - December 2026 Graduates"
