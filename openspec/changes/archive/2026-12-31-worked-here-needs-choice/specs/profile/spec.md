## MODIFIED Requirements

### Requirement: Application Answers has answers for one site
Application Answers SHALL list, under By Site, a row for each site with answers of its own, Workday first. Workday SHALL ask what to do when a form asks "Have you worked here before?", with Answer No and Leave It for Me and neither picked until the user picks one. It SHALL ask whether to fill in the user's skills, with Yes shown until the user picks No. Showing Yes SHALL NOT save it. A link to a row SHALL open it.

#### Scenario: Save an answer for Workday
- **WHEN** the user opens Workday under By Site, picks No for skills and presses Save
- **THEN** the extension leaves Workday's Skills box alone, and other sites are filled as before

#### Scenario: Saving another answer
- **WHEN** the user has not touched the Workday row and saves a different answer
- **THEN** no Workday answer is saved
