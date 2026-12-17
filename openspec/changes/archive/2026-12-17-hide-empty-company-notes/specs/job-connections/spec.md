## ADDED Requirements

### Requirement: The Company tab shows only real content
The job page SHALL show its Company tab only when it holds something: a fact from the checked company brief, the posting's own company text, the employer's website, or Possible Connections. The tab SHALL NOT say HireLoop has no notes on the company. With none of these, the tab SHALL NOT show and a link to `?tab=company` SHALL open the Overview.

#### Scenario: A company with no brief and only a website
- **WHEN** a job's company has a website and no brief, posting text or connections
- **THEN** the Company tab shows the website link and no line about notes

#### Scenario: Nothing to show
- **WHEN** a job has no brief facts, no company text in its posting, no website and no Possible Connections
- **THEN** the job page shows no Company tab

#### Scenario: A link to the hidden tab
- **WHEN** someone opens the job page with `?tab=company` and the Company tab is hidden
- **THEN** the Overview opens with no error

#### Scenario: Connections after applying
- **WHEN** a job has nothing else for the tab and the applicant has not applied
- **THEN** the tab is hidden, and it shows once Possible Connections exist after they apply
