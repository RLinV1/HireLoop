## ADDED Requirements

### Requirement: The app follows the phone's dark mode

The app SHALL draw with the website's dark palette when the phone is in dark mode and its light palette otherwise, and the HireLoop tab SHALL tell the website the phone prefers a dark color scheme when it does.

#### Scenario: A phone in dark mode

- **WHEN** the phone is in dark mode and the user opens the app
- **THEN** the app's screens are dark, and the website in the HireLoop tab sees `prefers-color-scheme: dark`
