## MODIFIED Requirements

### Requirement: A closed posting leaves the Auto Apply queue

When a queue tab's page is its hiring system's own notice that the posting is closed (Lever, Ashby, Greenhouse, Workable, Oracle or iCIMS), the extension SHALL tell the server the job is closed, set the tab's badge to say so, and leave the tab out of the web app's list of tabs. An iCIMS job search with `notFound=1`, or a Greenhouse company board with `error=true`, SHALL count as that notice.

#### Scenario: Lever says the posting is closed

- **WHEN** a queue tab shows Lever's notice that the job posting might have closed
- **THEN** the server is told the job is closed, the badge says the posting is closed, and the web app's list no longer shows that tab

#### Scenario: The server does not take it

- **WHEN** the server cannot be told that the posting is closed
- **THEN** the tab shows needs you and stays in the list

#### Scenario: Other wording on other sites

- **WHEN** a page on a site that is not one of these hiring systems says a job is closed
- **THEN** the extension does not report the job as closed

#### Scenario: Sent to the job search

- **WHEN** iCIMS sends a queue tab to its job search with `notFound=1`, or Greenhouse sends it to the company's board with `error=true`
- **THEN** the job is reported closed, not needs you

#### Scenario: A Greenhouse job page

- **WHEN** a Greenhouse job page itself has `error=true` in its address
- **THEN** the extension does not report the job as closed

### Requirement: Sponsorship wording keeps its meaning

The extension SHALL answer "work without sponsorship" and "permanently authorized to work" as yes only when the applicant is authorized and needs no sponsorship, and "will you require sponsorship" or "will you in the future require authorization to work" as the applicant's sponsorship answer. It SHALL leave one box that asks both questions for the applicant.

#### Scenario: Without sponsorship

- **WHEN** a form asks "Can you legally work in the US without sponsorship?" and the applicant needs sponsorship
- **THEN** the extension answers No

#### Scenario: Two questions in one

- **WHEN** a form asks "Are you authorized to work in the US? Will you require sponsorship?" in one box
- **THEN** the extension leaves it for the applicant

#### Scenario: Authorization needed in the future

- **WHEN** a form asks "Will you in the future require authorization to legally work in the United States?"
- **THEN** a US citizen gets No and a student who needs sponsorship gets Yes

#### Scenario: Permanently authorized

- **WHEN** a form asks "Are you permanently authorized to work for any employer in the United States?"
- **THEN** a US citizen gets Yes and a student who needs sponsorship gets No
