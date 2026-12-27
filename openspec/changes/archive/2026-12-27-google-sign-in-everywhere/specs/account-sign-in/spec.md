## ADDED Requirements

### Requirement: A Google account can add a password
A person who signed up with Google, LinkedIn or GitHub SHALL be able to set a password in Settings and then sign in with their email and that password too. Once it is set, Settings SHALL say so and SHALL ask for the current password before changing it. When HireLoop can't tell whether a password is set, it SHALL NOT change it.

#### Scenario: Adding a password to a Google account
- **WHEN** a person who signed up with Google sets a password in Sign-In & Security
- **THEN** the page shows the password as set, and their email and password sign them in

#### Scenario: Changing it later
- **WHEN** that person changes the password again
- **THEN** HireLoop asks for the current one first

### Requirement: Another sign-in method can be connected
A signed-in person SHALL be able to connect a Google account from Settings, also one with another email. A Google account that already signs in to another HireLoop account SHALL be refused, and the two accounts SHALL NOT be merged.

#### Scenario: A Google account with another email
- **WHEN** a person connects a Google account no HireLoop account uses
- **THEN** both ways sign in to the same account

#### Scenario: A Google account in use
- **WHEN** the Google account already signs in to another HireLoop account
- **THEN** nothing is connected and Settings says why

### Requirement: The extension offers Google where the server has it
The extension's sign-in screen SHALL show Continue with Google only when its server has Google sign-in on. It SHALL open the website's sign-in, where the person presses Connect.

#### Scenario: The live site
- **WHEN** a signed-out person opens the panel on a server with Google sign-in
- **THEN** Continue with Google is the first way to sign in

#### Scenario: A server without Google
- **WHEN** the server has no Google sign-in, or doesn't say
- **THEN** the button is not shown
