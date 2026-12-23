## ADDED Requirements

### Requirement: Possible connections show in the web app at once
The web app SHALL show a job's possible connections before the applicant has
applied: in the job page's Overview, on the application's own page, and, for a
company, on its company page. The extension SHALL NOT show them. A signed-in
applicant SHALL also get them for a job they track that the Jobs page doesn't
list, or one that closed after they applied, and SHALL NOT get another
applicant's tracked job. The route `POST /autofill/connections` SHALL NOT
exist.

#### Scenario: A job not applied to yet
- **WHEN** someone signed in opens a job they have not applied to
- **THEN** its Overview shows Possible Connections

#### Scenario: A job the Jobs page doesn't list
- **WHEN** a signed-in applicant tracks a job added by link, or a posting that closed after they applied
- **THEN** its connections are listed

#### Scenario: Another applicant's tracked job
- **WHEN** a signed-in applicant asks for the connections of a job only another applicant tracks
- **THEN** the answer is 404

#### Scenario: The extension
- **WHEN** the applicant fills a form in the extension
- **THEN** the side panel shows no Possible connections

### Requirement: A company's possible connections
A company's page SHALL list recruiter and team-page searches, alumni searches
for a signed-in applicant's schools, and at most five contacts its current
postings name, each once, with a link to the posting that names them.

#### Scenario: A contact named by two postings
- **WHEN** two postings of one company name Jane Doe
- **THEN** Jane Doe is listed once, with one of those postings

#### Scenario: Signed out
- **WHEN** the company connections are asked for without a token
- **THEN** there is no alumni search

## MODIFIED Requirements

### Requirement: The Company tab shows only real content
The job page SHALL show its Company tab only when it holds something: a fact from the checked company brief, the posting's own company text, or the employer's website. The tab SHALL NOT say HireLoop has no notes on the company. With none of these, the tab SHALL NOT show and a link to `?tab=company` SHALL open the Overview.

#### Scenario: A company with no brief and only a website
- **WHEN** a job's company has a website and no brief or posting text
- **THEN** the Company tab shows the website link and no line about notes

#### Scenario: Nothing to show
- **WHEN** a job has no brief facts, no company text in its posting, and no website
- **THEN** the job page shows no Company tab

#### Scenario: A link to the hidden tab
- **WHEN** someone opens the job page with `?tab=company` and the Company tab is hidden
- **THEN** the Overview opens with no error

#### Scenario: Connections after applying
- **WHEN** a job has nothing else for the tab and the applicant applies to it
- **THEN** the tab stays hidden, since Possible Connections are in the Overview

## REMOVED Requirements

### Requirement: Possible connections show in the web app once the applicant has applied
**Reason**: Connections show before applying too.
**Migration**: Use "Possible connections show in the web app at once".
