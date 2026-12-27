## ADDED Requirements

### Requirement: An added job can be tailored to and scored
A job the user added SHALL offer Tailor My Resume until they apply, and the ATS Score. Both SHALL read the title, company and description that user sent, and SHALL NOT read or share another user's. Keywords read from it SHALL be kept for that user only. Its job page link SHALL open the user's application.

#### Scenario: Tailoring to an added job
- **WHEN** a user presses Tailor My Resume on a job they added with a description
- **THEN** the keywords come from their description and the tailored resume names the company and title they typed

#### Scenario: Two users added the same link
- **WHEN** another user added the same link with a different title and description
- **THEN** neither user's tailoring, score or resume card shows the other's text

#### Scenario: The job was removed from the Tracker
- **WHEN** a user removes an added job they tailored a resume to
- **THEN** the resume stays and its card names no job
