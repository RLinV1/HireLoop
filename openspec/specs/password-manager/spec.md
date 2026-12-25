# password-manager Specification

## Purpose

The web app's Password Manager (`/passwords`): the sign-ins the extension made on hiring systems' sites and the ones the user saved, sealed on the user's own server (`backend/app/routers/site_accounts.py`).

## Requirements

### Requirement: Add and edit in a dialog

The Password Manager SHALL open a modal dialog for Add Password and for Edit. Add SHALL ask for the site address, an optional name, the email or user name and an optional password, and a blank password SHALL make the server create a strong one. Edit SHALL keep the site and SHALL keep the saved password when its box is left blank.

#### Scenario: Add with a blank password

- **WHEN** the user presses Add Password, enters `acme.wd5.myworkdayjobs.com` and an email, leaves the password blank and saves
- **THEN** the dialog closes, a new card for the site appears at the top, and it shows the strong password the server made

#### Scenario: Edit the email only

- **WHEN** the user presses Edit on a card, changes the email and saves with the password box blank
- **THEN** the card shows the new email and the saved password is unchanged

### Requirement: Search saved sign-ins

The Password Manager SHALL show a search box once at least one sign-in is saved. Every word typed SHALL have to appear, in any case, in a sign-in's name, site address or email for its card to stay. Passwords SHALL NOT be searched.

#### Scenario: Search by hiring system

- **WHEN** the user types `workday`
- **THEN** only the sign-ins whose site is a Workday address stay, and a line says so when none match

### Requirement: Each sign-in is its own card

Each saved sign-in SHALL be drawn as a separate card with the site's icon or initials, its name and address, the email with Copy, the password hidden with Show and Copy, Edit and Remove, and when it was last filled and last shown. A password SHALL reach the page only when the user presses Show or Copy, and Remove SHALL ask first.

#### Scenario: Show a password

- **WHEN** the user presses Show on a card
- **THEN** that card alone reads the password from the server and shows it, and Hide hides it again

### Requirement: One saved sign-in per site and email

The server SHALL keep at most one saved sign-in for a user, a site and an email or user name. A save or an edit that would make a second SHALL be refused with 409 and the message that the user already saved an account with that email for this site, also when two requests race.

#### Scenario: Two edits race for the same email

- **WHEN** an edit changes a sign-in's email to one the user saved for the same site a moment earlier, after the server's check for a duplicate
- **THEN** the server answers 409 with that message and both saved sign-ins stay as they were

### Requirement: A sign-in typed on a Create Account form is saved
After HireLoop fills a Create Account form, it SHALL save the email and password in the form when the user presses the site's own button and they differ from what it filled. It SHALL replace the password of a sign-in saved for the same site and email, and add a new one for another email. It SHALL save nothing before that press or while the password boxes differ.

#### Scenario: The user types another email and password
- **WHEN** the user replaces the filled email and password and presses Create Account
- **THEN** the new sign-in is saved beside the old one and is filled first on that site's Sign In form

#### Scenario: The user types another password only
- **WHEN** the user keeps the email, types a new password in both boxes and presses Create Account
- **THEN** the saved sign-in holds the new password

### Requirement: A saved sign-in page is only a web address

The API SHALL keep a saved account's sign-in page only when it is an http or https address, and the Passwords page SHALL print the account's name as a link only for such an address.

#### Scenario: A stored address that is not a web one

- **WHEN** a saved account's sign-in page reads `javascript://example.com/...`
- **THEN** the Passwords page prints the account's name as plain text, with no link
