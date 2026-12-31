## ADDED Requirements

### Requirement: The Jobs page opens in the order the person set
All Filters on the Jobs page SHALL offer a Default Sort of Best Match or Newest, Best Match until changed. The Jobs page SHALL open in that order, on that browser, whenever its address names no order. Clearing the filters SHALL NOT change it, and an order picked in the Sort menu SHALL last for that visit only.

#### Scenario: Newest is set
- **WHEN** the person picks Newest under Default Sort and presses Show Jobs
- **THEN** the list is drawn newest first at once, and the next visit from the sidebar opens newest first with the saved filters

#### Scenario: The panel is closed without applying
- **WHEN** the person picks another order and closes All Filters
- **THEN** the default order stays as it was
