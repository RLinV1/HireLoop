## ADDED Requirements

### Requirement: Workday's sign-in page counts as its job
On a Workday `/login` page whose `redirect` names a job page on the same site, the extension SHALL look up, save and follow that job page's address. A redirect to another site SHALL be ignored.

#### Scenario: A listed job
- **WHEN** the panel is open on Workday's sign-in page for a job HireLoop lists
- **THEN** Add to Tracker is not shown

#### Scenario: Signing in after a fill
- **WHEN** the person presses Fill on that sign-in page and then signs in to the application
- **THEN** the application is filled without a second press

#### Scenario: A redirect to another site
- **WHEN** the sign-in address leads to another site
- **THEN** the page's own address is used
