## MODIFIED Requirements

### Requirement: The page after sign-up says what happens next
After sign-up on a stack that sends a confirmation email, HireLoop SHALL tell the user to open it, in the same words whether or not the email already has an account. On a stack that sends none, HireLoop SHALL sign the user in with the password they typed. When that sign-in fails, it SHALL link to sign-in and say which password to use, including when the email already had an account.

#### Scenario: A confirmation email is needed
- **WHEN** the user signs up on a stack that confirms accounts by email
- **THEN** the page says "Check Your Inbox"

#### Scenario: The stack sends no confirmation email
- **WHEN** the user signs up on a stack with `AUTH_AUTOCONFIRM=true`
- **THEN** they are signed in and setup opens, with no second sign-in

#### Scenario: The email already has an account
- **WHEN** the user signs up on that stack with an email that has an account and a different password
- **THEN** the page says "Sign In to Continue", says to use the existing account's password and links to sign-in

## ADDED Requirements

### Requirement: A password can be shown while it is typed
Every password box SHALL have a button that shows the password and hides it again. The password SHALL be hidden until the button is pressed.

#### Scenario: Checking a typed password
- **WHEN** the user presses the eye in a password box
- **THEN** the box shows the password, the button's name becomes "Hide password", and pressing it again hides the password
