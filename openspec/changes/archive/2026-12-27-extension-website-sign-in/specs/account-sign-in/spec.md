## MODIFIED Requirements

### Requirement: The extension can sign in through the website
On the live server the extension SHALL offer one way to sign in, on the HireLoop website, with any way to sign in the website offers, and connecting to the live server SHALL open it in the same press. The website SHALL name the account and wait for the person to press Connect. The extension SHALL accept only a one-time code for a sign-in it started, from the website its server names, and its open panel SHALL then show the person signed in without being opened again.

#### Scenario: Signing in with Google
- **WHEN** a signed-out person presses Connect in the panel, signs in with Google on the website and presses Connect there
- **THEN** the extension is signed in to that account, with no password set, and the open panel shows it

#### Scenario: The same account again
- **WHEN** a person whose email the extension still remembers signs in on the website
- **THEN** the open panel leaves the sign-in screen

#### Scenario: A code the extension did not ask for
- **WHEN** a page sends the extension a code and no sign-in was started from its popup
- **THEN** the extension refuses it and stays as it was

#### Scenario: A code used twice
- **WHEN** a code that was already traded is sent again
- **THEN** the server refuses it and says to start again

## ADDED Requirements

### Requirement: The extension signs in to your own server with email and password
On any server but the live one, the extension's sign-in screen SHALL ask for that server's email and password and SHALL offer no other way to sign in.

#### Scenario: A self-hosted server
- **WHEN** a signed-out person opens the panel on their own server
- **THEN** it shows an email and password form, with no Google button and no link to a website

## REMOVED Requirements

### Requirement: The extension offers Google where the server has it
**Reason**: Google is on the website's own sign-in page, and self-hosted servers use email and password.
**Migration**: On the live server press Connect, then choose Google on the website.
