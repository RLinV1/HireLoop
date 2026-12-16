## ADDED Requirements

### Requirement: A queue tab's state and fills stay with its job's form

A queue tab's state SHALL come from every frame that reported a form, and needs_you when any of them leaves something for the applicant. The extension SHALL fill a queue tab only on its form's own site, a hiring system's site, or the page the posting's address first lands on. Signing out SHALL forget the queue's tabs and its Tab Closed list.

#### Scenario: A form inside a careers page

- **WHEN** the hiring system's form in a frame leaves a required field empty and the careers page around it reports its own small form as filled
- **THEN** the tab and the server show needs_you, until a fill of that frame leaves nothing for the applicant

#### Scenario: The applicant follows a link to another site

- **WHEN** a queue tab loads a page on a site that is not the form's own, not a hiring system's, and not the page the posting's address first landed on
- **THEN** the extension does not fill that page

#### Scenario: Sign out with queue tabs open

- **WHEN** the applicant signs out while queue tabs are open
- **THEN** the extension forgets those tabs and the Tab Closed list, takes their badges off, and fills none of them for the next person who signs in
