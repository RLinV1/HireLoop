## ADDED Requirements

### Requirement: Home's activity days are large enough to read

Home's activity chart SHALL show only as many recent weeks, ending today, as fit with each day about 14 pixels wide, up to a year. Its numbers SHALL cover the whole year.

#### Scenario: The side column on a computer
- **WHEN** Activity is about 336 pixels wide
- **THEN** the chart shows about the last 21 weeks, and Past Year still counts every application of the year

#### Scenario: A wide card
- **WHEN** Activity is 800 pixels wide
- **THEN** the chart shows the whole year
