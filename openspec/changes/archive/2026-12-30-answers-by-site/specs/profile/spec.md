## ADDED Requirements

### Requirement: Application Answers has answers for one site
Application Answers SHALL list, under By Site, a row for each site with answers of its own, Workday first. Workday SHALL ask whether to answer No to "Have you worked here before?" and whether to fill in the user's skills, with neither Yes nor No picked until the user picks one. A link to a row SHALL open it.

#### Scenario: Save an answer for Workday
- **WHEN** the user opens Workday under By Site, picks No for skills and presses Save
- **THEN** the extension leaves Workday's Skills box alone, and other sites are filled as before
