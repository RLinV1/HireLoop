## ADDED Requirements

### Requirement: The phone apps can sign in through the website
The Android and iPhone apps SHALL offer to sign in on the HireLoop website, in the phone's browser, with any way to sign in the website offers. The app SHALL trade only a code that answers a sign-in it started, and SHALL send it only to the server the person typed. After such a sign-in the app SHALL sign its own website tabs in.

#### Scenario: Signing in with Google on a phone
- **WHEN** a person presses Sign In on the Website, signs in with Google in the browser and presses Connect
- **THEN** the app opens again, signed in to that account, with no password set

#### Scenario: A link the app did not ask for
- **WHEN** another app or page opens a `hireloop://signed-in` link and no sign-in was started in the app
- **THEN** the app ignores the code and stays as it was

#### Scenario: Opening a website tab
- **WHEN** a person who signed in on the website opens the Documents or Profile tab
- **THEN** the tab shows their page without asking them to sign in again

#### Scenario: Going back without connecting
- **WHEN** a person closes the browser before pressing Connect
- **THEN** the app still shows its sign-in screen, ready to try again
