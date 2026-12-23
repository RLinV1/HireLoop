## ADDED Requirements

### Requirement: A board posting keeps its own page's date and places

The stack SHALL store the posting date a board posting's own page states when
it has none, and SHALL fill the posting's location from the places the page states when it has
none. An import that states no date or no location SHALL keep the stored one.

#### Scenario: The list gives no date

- **WHEN** a posting's list states no date and its page does
- **THEN** the posting is dated by the page, and leaves the Jobs page two weeks after that date

#### Scenario: A later read of the board

- **WHEN** the board is imported again and states no date or location for the posting
- **THEN** the stored date, location and location filters are unchanged

#### Scenario: The list names no place

- **WHEN** a posting has no stored location and its page names places
- **THEN** the posting shows them and location filters find it

### Requirement: An import never clears what a page gave

An import of a posting with no description SHALL keep the stored description and
every page fact the import does not state. An import with a description SHALL
replace them, clearing a fact it no longer states.

#### Scenario: A board's list changes

- **WHEN** a board whose list has no descriptions is imported again after its page was read
- **THEN** the posting's description, facts and embedding are unchanged

#### Scenario: Wiped postings are repaired

- **WHEN** an existing install upgrades
- **THEN** its published board postings with no description have their pages read again
