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

### Requirement: The extension signs in to your own server with email and password
On any server but the live one, the extension's sign-in screen SHALL ask for that server's email and password and SHALL offer no other way to sign in.

#### Scenario: A self-hosted server
- **WHEN** a signed-out person opens the panel on their own server
- **THEN** it shows an email and password form, with no Google button and no link to a website

### Requirement: Only a fresh reset link sets a password without the old one

`/login/new-password` SHALL set a new password only for a session that an email link (a password reset link) opened in the last 30 minutes, as the session token's signed `amr` claim shows. Any other session SHALL change its password in Settings > Sign-In & Security, which asks for the current one.

#### Scenario: A reset link opens the page

- **WHEN** a person opens a password reset link and sets a new password within 30 minutes
- **THEN** the new password is saved

#### Scenario: A signed-in session without a reset link

- **WHEN** a person signed in with a password or Google opens `/login/new-password`
- **THEN** they are sent to Settings > Sign-In & Security, and a direct submit of the form is refused with "Your reset link has expired"

#### Scenario: An old reset session

- **WHEN** more than 30 minutes have passed since the reset link opened the session
- **THEN** the form is refused with "Your reset link has expired"

### Requirement: Sign In keeps a Gmail connection that came back to a signed-out browser

When Google sends the browser back to finish a Gmail connection and that browser is not signed in to HireLoop, the website SHALL send it to Sign In and, once signed in, back to finish the connection with Google's answer. The API SHALL still refuse a connection started from another account.

#### Scenario: Google opens in a browser that isn't signed in

- **WHEN** a person connects Gmail from the phone app, Google's page opens in the phone's browser, and that browser is not signed in to HireLoop
- **THEN** HireLoop asks them to sign in and then finishes connecting Gmail

#### Scenario: Already signed in with a next page

- **WHEN** a signed-in person opens `/login?next=` with a page Sign In may go back to
- **THEN** they go to that page, not Home

### Requirement: Forgot Password says when it couldn't send the email

Forgot Password SHALL say "We couldn't send the email right now. Try again in a few minutes." when the auth service refuses for a rate limit or a server error, and SHALL otherwise always say the email was sent, so it never shows whether an account exists.

#### Scenario: The email limit is reached

- **WHEN** the auth service answers 429 to a reset request
- **THEN** the form shows that the email couldn't be sent

### Requirement: Forgot Password checks for bots
Where Turnstile keys are set, Forgot Password SHALL send a reset email only for a token made by its own form on this site's hostname. An error SHALL keep the typed email in the field.

#### Scenario: A script with no token
- **WHEN** a request asks for a reset email with no token, or with one made by another form or site
- **THEN** no email is sent and the page asks for the check

#### Scenario: No Turnstile keys
- **WHEN** the server has no Turnstile keys
- **THEN** Forgot Password works with no check

### Requirement: Password and code limits survive a restart
The limits on wrong passwords, Gmail app passwords, password reveals and Gmail code checks SHALL be kept in the database, so a restart does not reset them and every API process counts together. HireLoop SHALL store a hash in place of the email or address, and SHALL remove a try once it no longer counts.

#### Scenario: The server restarts
- **WHEN** someone has used every wrong password for an email and the API restarts
- **THEN** the next try is still refused, with how long to wait

#### Scenario: Two API processes
- **WHEN** wrong passwords for one email reach two processes
- **THEN** they count toward one limit
