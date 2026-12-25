## ADDED Requirements

### Requirement: Fill again keeps the applicant's answers
A question that holds an answer SHALL NOT be listed under Needs you, whether or not HireLoop has a saved answer for it. When a required question or a required consent box already held its answer the first time HireLoop looked at the page, Submit for Me SHALL leave Submit to the applicant.

#### Scenario: An unknown question answered by hand
- **WHEN** the applicant picks No for "Are you a current or previous employee?" and presses Fill again
- **THEN** the question is no longer under Needs you and the answer is unchanged

#### Scenario: The page picked an answer
- **WHEN** a required question HireLoop has no saved answer for opens with an option already picked
- **THEN** HireLoop keeps it and does not press Submit

### Requirement: The panel shows the application only
The panel SHALL show one form for the current page: the one with the most fields HireLoop knows. On a page that embeds an application from a hiring system, HireLoop SHALL neither fill nor count the page's own form, unless that form takes a file or a password.

#### Scenario: A careers page with its own small form
- **WHEN** a company's careers page has a contact form and embeds Greenhouse's application
- **THEN** the panel shows Greenhouse's application, with no menu, and the contact form stays untouched
