## ADDED Requirements

### Requirement: Tracker events and emails come in pages
The API SHALL answer an applicant's tracker events and emails newest first, 50 at a time unless asked for fewer or up to 100, and SHALL take the last one read to answer the next page. It SHALL answer the number of emails and of unread emails apart from the page. The Tracker SHALL still show every event. The Inbox SHALL show Load More while there are more emails.

#### Scenario: A long history
- **WHEN** an applicant has more than 100 events on the Tracker
- **THEN** each answer holds at most 100 and the Tracker shows all of them

#### Scenario: More emails than one page
- **WHEN** the Inbox holds more emails than it shows
- **THEN** Load More adds the next 50 and the unread count covers all of them
