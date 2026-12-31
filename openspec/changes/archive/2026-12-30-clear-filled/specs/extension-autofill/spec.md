## ADDED Requirements

### Requirement: Clear takes back what HireLoop filled
After a fill the review SHALL offer Clear What HireLoop Filled. It SHALL blank only the fields the fill set, or HireLoop AI wrote, that the person has not changed since, and untick only the boxes HireLoop ticked. It SHALL leave a field the page can't blank as it is and name it. It SHALL NOT press anything that sends the form or moves it on.

#### Scenario: The wrong form
- **WHEN** the person presses Clear after a fill
- **THEN** the filled fields are blank, the ticked boxes are unticked, and what the page or the person had put there stays

#### Scenario: A field the person changed
- **WHEN** the person edited a filled field and presses Clear
- **THEN** that field keeps their text

#### Scenario: A choice the page can't blank
- **WHEN** a filled question is a pair of radio buttons
- **THEN** it keeps its answer and the panel names it for the person to change

#### Scenario: An Auto Apply tab
- **WHEN** the person presses Clear on a queued job's form that was ready to submit
- **THEN** HireLoop does not submit it and the job shows Needs you
