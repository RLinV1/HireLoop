## ADDED Requirements

### Requirement: Swipe is experimental in the desktop app

The desktop app SHALL show its Swipe tab, its Go menu item and its tray item only while the applicant's Swipe setting (the website's Settings > Experimental Features) is on, and SHALL open on the HireLoop tab when it is off. It SHALL read the setting again when the window comes to the front and when the HireLoop tab is left. A server older than the setting SHALL show Swipe as before.

#### Scenario: Swipe is off

- **WHEN** an applicant whose Swipe setting is off signs in
- **THEN** the HireLoop tab opens and there is no Swipe tab or menu item

#### Scenario: Turned on on the website

- **WHEN** the applicant turns Swipe on in the website's Settings and leaves the HireLoop tab
- **THEN** the Swipe tab and its menu item appear
