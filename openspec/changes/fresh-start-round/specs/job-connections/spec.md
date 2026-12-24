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
- **THEN** the tab stays hidden, since Possible Connections have their own tab

### Requirement: Possible connections show in the web app at once
The web app SHALL show a job's possible connections before the applicant has
applied: in the job page's Connections tab, on the application's own page, and, for a
company, on its company page. The extension SHALL NOT show them. A signed-in
applicant SHALL also get them for a job they track that the Jobs page doesn't
list, or one that closed after they applied, and SHALL NOT get another
applicant's tracked job. The route `POST /autofill/connections` SHALL NOT
exist.

#### Scenario: A job not applied to yet
- **WHEN** someone signed in opens a job they have not applied to
- **THEN** its Connections tab shows Possible Connections

#### Scenario: A job the Jobs page doesn't list
- **WHEN** a signed-in applicant tracks a job added by link, or a posting that closed after they applied
- **THEN** its connections are listed

#### Scenario: Another applicant's tracked job
- **WHEN** a signed-in applicant asks for the connections of a job only another applicant tracks
- **THEN** the answer is 404

#### Scenario: The extension
- **WHEN** the applicant fills a form in the extension
- **THEN** the side panel shows no Possible connections

## ADDED Requirements

### Requirement: The ATS score and connections have their own tabs
The job page SHALL show an ATS Score tab for a signed-in applicant and a Connections tab for a job with possible connections, beside Overview and Company. A tab with nothing to show SHALL NOT appear, and its address SHALL open the Overview. A score SHALL stay when the applicant moves between tabs.

#### Scenario: A signed-in applicant
- **WHEN** an applicant opens a job with possible connections
- **THEN** the page has Overview, ATS Score and Connections tabs, and the Overview holds neither the score nor the connections

#### Scenario: Signed out
- **WHEN** someone signed out opens a job with `?tab=ats`
- **THEN** the Overview opens and there is no ATS Score tab
