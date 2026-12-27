## ADDED Requirements

### Requirement: A new install connects to the live site
With no saved server, the panel SHALL offer the live site with one Connect
button, and SHALL ask Chrome for that site and its API only. The extension
SHALL contact no server before the press.

#### Scenario: First connect
- **WHEN** the applicant presses Connect on a new install and allows the access
- **THEN** the extension saves the live site's API address and shows the sign-in form

#### Scenario: Access refused
- **WHEN** the applicant refuses the access Chrome asks for
- **THEN** no server is contacted and no address is saved

### Requirement: A self-hosted server is set under Settings
The panel SHALL take a self-hosted server's API address under Settings, and
Change beside the saved server SHALL sign out, forget it and open that form. A
saved self-hosted address SHALL NOT be replaced by the live site's.

#### Scenario: Connecting to an own server
- **WHEN** the applicant opens Settings on a new install and enters `http://localhost:8000`
- **THEN** the extension connects to that address and never contacts the live site

#### Scenario: A saved server lost its permission
- **WHEN** Chrome no longer lets the extension reach a saved self-hosted server
- **THEN** the panel opens the address form with that address filled in
