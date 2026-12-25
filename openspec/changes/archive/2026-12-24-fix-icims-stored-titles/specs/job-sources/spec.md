## ADDED Requirements

### Requirement: Stored slug titles are replaced by the page's title

The stack SHALL read once more the page of each open iCIMS posting of the last
two weeks whose stored title is all lower case, and take the page's title. Role
tags SHALL come from the stored title. A page read that gives no description
SHALL NOT change a posting that has one.

#### Scenario: A card that shows a slug
- **WHEN** the database is migrated and the next round reads the posting's page
- **THEN** the card shows the page's title, and its role tags follow that title

#### Scenario: A page with a lowercase title
- **WHEN** the page itself states an all-lowercase title
- **THEN** it is stored and the page is not read again

#### Scenario: A page that no longer describes the job
- **WHEN** the read page gives no description
- **THEN** the stored description and facts stay
