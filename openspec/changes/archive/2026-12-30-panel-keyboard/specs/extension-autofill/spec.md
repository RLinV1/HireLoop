## ADDED Requirements

### Requirement: Escape folds the panel on the page
Escape pressed inside the panel on top of the page SHALL fold it to its icon and SHALL put the cursor back in the page's own box it was in, or on the icon when there is none. In Chrome's side panel Escape SHALL do nothing.

#### Scenario: Escape after typing on the page
- **WHEN** the cursor was in a box on the page, the person opened the panel and presses Escape in it
- **THEN** the panel folds and the cursor is in that box again

### Requirement: A shortcut opens or closes HireLoop
The extension SHALL offer a command that opens or closes HireLoop where the person chose to have it, with no keys set until the person picks them. It SHALL never fill the page and SHALL never close HireLoop opened as a tab.

#### Scenario: The side panel is open
- **WHEN** the person presses the shortcut with the side panel open in that window
- **THEN** the side panel closes

#### Scenario: On top of the page
- **WHEN** the person chose on top of the page and presses the shortcut twice
- **THEN** the panel opens and then folds
