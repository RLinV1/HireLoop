## ADDED Requirements

### Requirement: A link opens Google for verification codes
The website's Notifications settings SHALL offer an address that opens Google's consent page for Fill Verification Codes From Gmail at once. It SHALL do so only while the switch is off and Google's consent is what turns it on. The address SHALL NOT turn the switch on by itself.

#### Scenario: The switch is off
- **WHEN** a signed-in user opens the address with the switch off
- **THEN** Google asks for permission, and the switch is on after the user agrees

#### Scenario: No consent is needed
- **WHEN** the user's Gmail may already be read
- **THEN** the page shows the switch and leaves it off
