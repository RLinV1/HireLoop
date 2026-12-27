## ADDED Requirements

### Requirement: A job is added by its link
The Tracker SHALL offer Add Job, which takes a job's link, title and company and an optional description of at most 60,000 characters, and puts the job on the user's Tracker. HireLoop SHALL NOT open the link. A job already on the Tracker SHALL keep its stage and SHALL NOT be added twice.

#### Scenario: A job HireLoop does not list
- **WHEN** the user adds a link HireLoop does not list
- **THEN** the job shows in In Progress with the company and title they typed, and on no other user's Tracker or Jobs page

#### Scenario: A job already tracked
- **WHEN** the user adds the link of a job they applied to
- **THEN** it stays in Applied and HireLoop says it is already on the Tracker

### Requirement: An added job's description belongs to the user who sent it
HireLoop SHALL keep the description on the sender's own application as plain text and SHALL NOT show it to another user or use it in another user's AI prompts. A description sent again SHALL replace the user's own; an add without one SHALL keep it. A posting that has its own description SHALL keep using that one.

#### Scenario: Two users add the same link
- **WHEN** one user adds a link with a description and another adds the same link without one
- **THEN** the second user sees no description

#### Scenario: Reading it back
- **WHEN** the user opens the application of an added job with a description
- **THEN** the Overview tab shows it as plain text, with any HTML in it shown as typed
