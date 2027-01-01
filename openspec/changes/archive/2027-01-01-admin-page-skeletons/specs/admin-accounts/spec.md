## ADDED Requirements

### Requirement: Admin pages show they are loading
The Admin page and the App Health pages SHALL draw a skeleton while their content is read. The Admin page's tabs SHALL stay in place while a tab loads, and a failed read of the tab counts SHALL leave the counts out and nothing else.

#### Scenario: Opening a tab
- **WHEN** an admin presses a tab whose content is still being read
- **THEN** the tabs stay, a skeleton takes the place of the last tab's content, and the new content replaces it

#### Scenario: Opening an App Health page
- **WHEN** the main admin presses Scrape Health and its numbers take several seconds
- **THEN** the admin shell shows a skeleton until the numbers arrive

#### Scenario: The counts cannot be read
- **WHEN** the read of the tab counts fails
- **THEN** the tabs show without counts and the open tab still loads
