## MODIFIED Requirements

### Requirement: The iOS Auto Apply tab holds its settings and the statistics
The Auto Apply tab SHALL show the switches of the website's Settings > Auto Apply (Submit for Me, Submit Without Review and Create Accounts for Me), with the website's words and as the server keeps them, and show the statistics under them. A change SHALL save at once and SHALL send only the switch that changed, so the server keeps every other setting.

#### Scenario: Turning Submit for me off on iOS

- **WHEN** the applicant turns off Submit for Me on the Auto Apply tab
- **THEN** the server keeps it off, and every other setting stays as it was, one changed on the website a moment ago included

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile

### Requirement: The iOS Auto Apply settings read with missing keys
The iOS app SHALL read the Auto Apply settings even when the server leaves a key out, taking the same defaults as the Android app and the website: Submit for Me on, Submit Without Review off, Create Accounts for Me on.

#### Scenario: An older server

- **WHEN** the server's answer has no `submit_without_review` or `create_account_for_me` key
- **THEN** the Auto Apply tab shows the switches with those defaults instead of failing
