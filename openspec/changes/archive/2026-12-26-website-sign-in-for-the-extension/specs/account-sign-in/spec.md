## ADDED Requirements

### Requirement: The extension can sign in through the website
The extension SHALL offer to sign in on the HireLoop website, with any way to sign in the website offers. The website SHALL name the account and wait for the person to press Connect. The extension SHALL accept only a one-time code for a sign-in it started, from the website its server names.

#### Scenario: Signing in with Google
- **WHEN** a signed-out person presses Sign In on the Website, signs in with Google and presses Connect
- **THEN** the extension is signed in to that account, with no password set

#### Scenario: A code the extension did not ask for
- **WHEN** a page sends the extension a code and no sign-in was started from its popup
- **THEN** the extension refuses it and stays as it was

#### Scenario: A code used twice
- **WHEN** a code that was already traded is sent again
- **THEN** the server refuses it and says to start again
