## REMOVED Requirements

### Requirement: Admins see activity totals
**Reason**: the Stats tab shows the same numbers over time.
**Migration**: open Admin > Stats.

## ADDED Requirements

### Requirement: Admins see stats by day
The Admin page SHALL have a Stats tab with users online (last 5 minutes) and jobs in progress, and for each of the last 7 or 30 UTC days the active users, new users, applications filled and sent, form pages with a failed field, and fields left to the user. It SHALL show the last 30 days by hiring system too. It SHALL NOT show who did what.

#### Scenario: An admin opens Stats
- **WHEN** an admin opens the Stats tab and picks 7 Days
- **THEN** each chart shows seven days, a day with nothing as zero

#### Scenario: A person who comes back the same day
- **WHEN** one person uses HireLoop many times in a day
- **THEN** that day's active users count them once

#### Scenario: A Workday walk
- **WHEN** one Workday application is filled over several steps
- **THEN** Applications Filled counts it once

#### Scenario: Someone who is not an admin
- **WHEN** any other user asks the API for the stats
- **THEN** the API refuses
