# account-sign-in Specification

## Purpose
How HireLoop checks a password, and how it stops someone from guessing one, on
the website, in the extension and in the phone apps.

## Requirements

### Requirement: Wrong passwords are limited everywhere a password is checked
HireLoop SHALL count wrong passwords per email and per browser address across the website, the extension and the phone apps, and SHALL refuse further tries for a while once either limit is reached. A correct sign-in SHALL clear the email's count.

#### Scenario: Too many wrong passwords on the website
- **WHEN** someone enters 5 wrong passwords for one email on the sign-in page within 15 minutes
- **THEN** the next try is refused, even with the right password, and the form says how long to wait

#### Scenario: Guessing the current password in Settings
- **WHEN** someone enters 5 wrong current passwords in Sign-In & Security within 15 minutes
- **THEN** the next try is refused and the form says how long to wait

#### Scenario: Another person on the same server
- **WHEN** one browser has reached its address's limit
- **THEN** a person in another browser at another address can still sign in through the website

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
