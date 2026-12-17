## MODIFIED Requirements

### Requirement: A queue tab's state and fills stay with its job's form

A queue tab's state SHALL come from every frame that reported a form, and needs_you when any of them leaves something for the applicant. The extension SHALL fill a queue tab only on its form's own site, a hiring system's site, or the page the posting's address first lands on. A queue tab SHALL speak for its job only on that job's own pages: a site the queue let it fill and, on a hiring system whose address names the job posting, the same posting. On any other page the extension SHALL treat the tab as one outside the queue. The page at the time of the Submit press decides which job the submit finishes. Signing out SHALL forget the queue's tabs and its Tab Closed list.

#### Scenario: A form inside a careers page

- **WHEN** the hiring system's form in a frame leaves a required field empty and the careers page around it reports its own small form as filled
- **THEN** the tab and the server show needs_you, until a fill of that frame leaves nothing for the applicant

#### Scenario: The applicant follows a link to another site

- **WHEN** a queue tab loads a page on a site that is not the form's own, not a hiring system's, and not the page the posting's address first landed on
- **THEN** the extension does not fill that page

#### Scenario: Sign out with queue tabs open

- **WHEN** the applicant signs out while queue tabs are open
- **THEN** the extension forgets those tabs and the Tab Closed list, takes their badges off, and fills none of them for the next person who signs in

#### Scenario: The tab moves to another job posting

- **WHEN** the applicant moves a queue tab to another job posting on the same hiring system and fills a form there
- **THEN** that page is not filled for the queue, its fill counts are not credited to the queued job, and the queued job's drafts and saved answers are not used

#### Scenario: A submit on another job posting

- **WHEN** the applicant presses Submit on another job posting in a queue tab and the page confirms it
- **THEN** the queued job is not finished as submitted, and the application is tracked by its own link

#### Scenario: A thank-you page on another site

- **WHEN** the applicant presses Submit on the queued job's form and the confirmation loads on another site
- **THEN** the queued job is finished as submitted

#### Scenario: A different page of the same posting

- **WHEN** a queue tab moves from the job's form to that posting's confirmation page, or the same posting under another address of its hiring system
- **THEN** the tab still speaks for the queued job
