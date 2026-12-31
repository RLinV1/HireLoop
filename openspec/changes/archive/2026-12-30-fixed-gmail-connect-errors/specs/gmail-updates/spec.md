## ADDED Requirements

### Requirement: A Gmail connect error uses HireLoop's own words
When connecting Gmail fails, Settings > Notifications SHALL show one of HireLoop's own sentences, chosen by a short code in the address. It SHALL NOT show text taken from the address.

#### Scenario: Google's consent was refused
- **WHEN** a person cancels on Google's page
- **THEN** Settings says that the Google sign-in was cancelled

#### Scenario: A crafted link
- **WHEN** a person opens a link to Settings whose error holds any other text
- **THEN** Settings says that Gmail sign-in failed and to try Connect again, and does not show that text
