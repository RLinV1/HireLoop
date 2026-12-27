## ADDED Requirements

### Requirement: The activity chart can be worked from a screen reader
Home's activity chart SHALL tell a screen reader it is a chart that takes keys, so the arrow keys and Enter reach it, and SHALL say each day it lands on.

#### Scenario: Reading a day
- **WHEN** a screen reader user focuses the chart and presses an arrow key
- **THEN** the day and its number of applications are read

### Requirement: A row of tabs shows there are more
A row of tabs that scrolls sideways SHALL fade at each end that has more tabs past it, and SHALL keep the open tab clear of the fade.

#### Scenario: Admin on a phone
- **WHEN** the Admin page opens on a phone too narrow for its tabs
- **THEN** the right end of the row fades, and the open tab is whole
