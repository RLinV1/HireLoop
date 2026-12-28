## ADDED Requirements

### Requirement: A resume in a closed upload step is shown
When a hiring system keeps its resume upload in a closed step (Avature's From Device), the extension SHALL open that step once the resume is in it, SHALL NOT open the computer's file window, and SHALL leave Continue to the applicant.

#### Scenario: IBM's options to apply
- **WHEN** the applicant presses Fill on a page offering Without Resume, Copy & Paste and From Device
- **THEN** the From Device step opens with the resume's name and its Continue button, and the panel counts the resume as filled

#### Scenario: The resume was already in the closed step
- **WHEN** the applicant presses Fill again and the step is still closed
- **THEN** the step opens and no second file is sent

### Requirement: The company's name is not the job's title
The panel SHALL NOT title a job with a heading that is only the company's name when the page names the job elsewhere.

#### Scenario: A hidden heading that says IBM
- **WHEN** the page's first heading is "IBM" and the next names the job
- **THEN** the panel shows the job's name
