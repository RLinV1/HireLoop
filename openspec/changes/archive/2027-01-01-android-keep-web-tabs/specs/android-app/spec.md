## ADDED Requirements

### Requirement: Dark mode and a font size keep the Android website tabs
When the phone's dark mode or font size changes, the Android app SHALL keep its activity and the website tabs' pages, with what was typed, their history and a file being picked, and SHALL redraw in the new theme and text size. When Android recreates the activity for another change, the app SHALL open each website tab's pages and history again, keeping them only in memory.

#### Scenario: Dark mode while a form is half filled
- **WHEN** the user has typed in a form in the Documents tab and turns the phone's dark mode on
- **THEN** the same page shows with what was typed, the website sees `prefers-color-scheme: dark`, and the app's screens and status bar are dark

#### Scenario: A larger font size
- **WHEN** the user makes the phone's font size larger
- **THEN** the page is not reloaded and its text grows as in a view opened at that size

#### Scenario: The activity is recreated
- **WHEN** Android recreates the activity while the Documents tab shows a page
- **THEN** the tab opens the same page again, with its history
