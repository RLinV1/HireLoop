## ADDED Requirements

### Requirement: A reloaded extension leaves no dead panel on the page
When the extension is reloaded or updated, a panel or icon its old copy drew on a page SHALL leave that page within about a second. The toolbar icon SHALL open a working one.

#### Scenario: The extension is reloaded
- **WHEN** the panel is on top of a page and the extension is reloaded
- **THEN** the panel and its icon leave the page, and no error is logged
