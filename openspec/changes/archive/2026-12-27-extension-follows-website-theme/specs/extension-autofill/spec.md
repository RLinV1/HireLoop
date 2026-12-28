## RENAMED Requirements

- FROM: `### Requirement: The extension follows the computer's theme`
- TO: `### Requirement: The extension follows the website's theme`

## MODIFIED Requirements

### Requirement: The extension follows the website's theme
The panel, its Settings and its sign-in form SHALL draw in the Appearance the person picked on the HireLoop website the extension is connected to. With System picked, or no pick, they SHALL draw dark when the computer is set to dark and light otherwise. Words SHALL hold 4.5:1 against what they sit on in both.

#### Scenario: Dark picked on the website
- **WHEN** the person picks Dark on the website on a computer set to light
- **THEN** an open panel turns dark at once, and later panels open dark

#### Scenario: A dark computer
- **WHEN** the panel opens on a computer set to dark and the person never picked a theme
- **THEN** it draws dark, in the side panel and on top of the page
