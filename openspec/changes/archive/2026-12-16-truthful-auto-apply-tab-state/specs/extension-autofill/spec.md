## ADDED Requirements

### Requirement: A closed posting leaves the Auto Apply queue

When a queue tab's page is its hiring system's own notice that the posting is closed (Lever, Ashby, Greenhouse, Workable or Oracle), the extension SHALL tell the server the job is closed, set the tab's badge to say so, and leave the tab out of the web app's list of tabs.

#### Scenario: Lever says the posting is closed

- **WHEN** a queue tab shows Lever's notice that the job posting might have closed
- **THEN** the server is told the job is closed, the badge says the posting is closed, and the web app's list no longer shows that tab

#### Scenario: The server does not take it

- **WHEN** the server cannot be told that the posting is closed
- **THEN** the tab shows needs you and stays in the list

#### Scenario: Other wording on other sites

- **WHEN** a page on a site that is not one of these hiring systems says a job is closed
- **THEN** the extension does not report the job as closed

### Requirement: A state or submit the server did not take is not forgotten

The extension SHALL send a queue tab's fill state again with its next report when the server did not take it, also when the server could not name the applicant. When the server does not take a submit, the tab SHALL keep its state and its badge SHALL tell the applicant to mark the job on the Auto Apply page.

#### Scenario: A fill state fails once

- **WHEN** the server refuses a tab's needs you state and the form is reported again
- **THEN** the state is sent again once, and not again after the server takes it

#### Scenario: A submit fails

- **WHEN** the page confirms a submit and the server cannot be told
- **THEN** the tab stays as it was and its badge says to mark it on the Auto Apply page

### Requirement: A queue tab that cannot read the applicant's data needs you

When the extension cannot read the applicant's saved data, a queue tab SHALL NOT stay on filling. The tab SHALL report needs you, with the reason shown in the side panel.

#### Scenario: The saved data cannot be read

- **WHEN** a queue tab's form is scanned and the saved data cannot be read
- **THEN** the side panel says it could not read the data, and the tab reports needs you

### Requirement: Nothing filled, or only an email box, is never Ready

A queue tab SHALL NOT be Ready when its fill touched no field, or when the only field it filled was an email box. The first counts as a page with no form and the second as an account step the applicant sends.

#### Scenario: A page where nothing matched

- **WHEN** a fill finds only fields it does not touch
- **THEN** the page counts as having no form, and a tab still on filling shows needs you

#### Scenario: Only an email box

- **WHEN** a first step asks only for an email and the fill fills it
- **THEN** the tab shows needs you

### Requirement: An embedded form speaks before its page

When a page has an embedded form and no fields of its own, the extension SHALL wait 45 seconds before it reports to the queue, so the embedded form's own report comes first.

#### Scenario: A careers page around a form

- **WHEN** a careers page has an embedded form and no fields of its own
- **THEN** the page reports after 45 seconds, and the embedded form reports as soon as it is filled
