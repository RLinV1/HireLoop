## ADDED Requirements

### Requirement: An empty Workday search ends at once
When a Workday search box answers with "No Items" and keeps saying so for about half a second, the extension SHALL end that search and go on to the next name or field. It SHALL keep waiting while results may still replace it.

#### Scenario: A major Workday does not list
- **WHEN** the extension searches a major's first name and Workday says "No Items"
- **THEN** it searches the next name without waiting the full 4 seconds

#### Scenario: Results follow
- **WHEN** Workday shows "No Items" for a moment and then lists the school
- **THEN** the school is picked from that same search
