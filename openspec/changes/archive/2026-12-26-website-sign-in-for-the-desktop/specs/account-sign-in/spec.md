## ADDED Requirements

### Requirement: The desktop app can sign in with Google, LinkedIn or GitHub
The desktop app SHALL open the HireLoop website in the person's browser when they choose Google, LinkedIn or GitHub, and SHALL sign in its own window once they press Connect there. It SHALL ignore a link that answers no sign-in it started. The website SHALL trade a code with its verifier only for the desktop app.

#### Scenario: Signing in with Google in the desktop app
- **WHEN** a person presses Google in the desktop app, signs in in the browser and presses Connect
- **THEN** the app comes forward, signed in to that account, on Home

#### Scenario: A link the desktop app did not ask for
- **WHEN** a page opens a `hireloop://signed-in` link and no sign-in was started in the app
- **THEN** the app's window stays on the page it was on

#### Scenario: A sign-in link opened in a normal browser
- **WHEN** someone opens a link to the hand-over page with a code and a verifier in a normal browser
- **THEN** that browser is not signed in
