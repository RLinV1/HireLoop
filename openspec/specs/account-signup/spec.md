# account-signup Specification

## Purpose
How a person makes a HireLoop account with an email address and a password, and
what the page after sign-up tells them to do next. Design notes:
`frontend/docs/auth.md`.

## Requirements

### Requirement: Sign-up asks for the password twice
The sign-up form SHALL ask for the password and for the same password again, and
SHALL NOT create an account when the two differ.

#### Scenario: The passwords differ
- **WHEN** the user presses Create Account with two passwords that differ
- **THEN** the form says "Passwords do not match.", keeps what was typed and creates no account

#### Scenario: The passwords match
- **WHEN** the user presses Create Account with the same password twice
- **THEN** the account is created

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

### Requirement: A sign-in provider's button is shown only when it can work
HireLoop SHALL draw the Google, LinkedIn and GitHub buttons on /login and /signup only for a provider that is switched on: Google when HireLoop's own Google callback is set up or the auth service has it on, LinkedIn and GitHub when the auth service has them on. When the auth service's settings cannot be read, it SHALL draw all three.

#### Scenario: Both providers are off
- **WHEN** the auth service reports Google, LinkedIn and GitHub off and no own Google callback is set up
- **THEN** /login and /signup show only the email form, with no gap and no "or sign in with email" line

#### Scenario: One provider is on
- **WHEN** the auth service reports only LinkedIn on
- **THEN** the pages draw the LinkedIn button alone, above the email divider

#### Scenario: The settings cannot be read
- **WHEN** the auth service does not answer within 2 seconds
- **THEN** all three buttons are drawn and the email form works as before

#### Scenario: Only GitHub is on
- **WHEN** the auth service reports only GitHub on
- **THEN** /login and /signup draw the GitHub button alone, above the email divider

### Requirement: Marketing pages and Settings follow the same rule
The marketing sign-up buttons SHALL be removed once the server says their provider cannot work, and Settings > Security SHALL list a provider only when it can work or is already connected. Only which buttons to show SHALL reach the browser.

#### Scenario: A marketing page on a stack with Google off
- **WHEN** a visitor opens the home page and the server reports Google off
- **THEN** the Google button is removed and the LinkedIn button, if on, stays

#### Scenario: A connected provider that is now off
- **WHEN** an account has Google connected and Google is switched off
- **THEN** Settings still lists Google, so the user can disconnect it

### Requirement: The failure message names only the providers shown
When a sign-in with a provider fails, /login SHALL say so in words that name only the providers drawn.

#### Scenario: Only Google is shown
- **WHEN** /login opens with `error=oauth` and only Google is on
- **THEN** the message says "We couldn't sign you in with Google. Try again, or sign in with your email."

### Requirement: Email confirmation is off unless the stack turns it on
A self-hosted Compose stack SHALL let a new account sign in at once unless
`AUTH_AUTOCONFIRM=false` is set. The live site's host files SHALL always ask
for the emailed confirmation link.

#### Scenario: A new self-hosted stack
- **WHEN** someone signs up on a stack whose `.env` does not name `AUTH_AUTOCONFIRM`
- **THEN** the account is confirmed and can sign in at once, and no email is sent

#### Scenario: Confirmation turned on
- **WHEN** someone signs up on a stack with `AUTH_AUTOCONFIRM=false`
- **THEN** a confirmation link is emailed and sign-in waits until it is opened

#### Scenario: The live site
- **WHEN** the live site's host files run with an `.env` that says `AUTH_AUTOCONFIRM=true`
- **THEN** a new account still needs the emailed link

### Requirement: A password can be shown while it is typed
Every password box SHALL have a button that shows the password and hides it again. The password SHALL be hidden until the button is pressed.

#### Scenario: Checking a typed password
- **WHEN** the user presses the eye in a password box
- **THEN** the box shows the password, the button's name becomes "Hide password", and pressing it again hides the password

### Requirement: Sign-up can be invite-only
When `SIGNUP_ALLOWED_EMAILS` is set, HireLoop SHALL make an account only for an email on that list, at a listed `@domain` or approved from the waitlist, ignoring letter case, for email and provider sign-up alike. When it is empty, anyone SHALL be able to sign up. An account that already exists SHALL keep working. An approval SHALL last until that person's account is deleted, so signing up again sends a new confirmation email, and SHALL leave the waitlist page once they have an account.

#### Scenario: An invited email
- **WHEN** someone signs up with an email on the list
- **THEN** the account is created as usual

#### Scenario: An email that is not invited
- **WHEN** someone signs up with an email that is neither on the list nor approved
- **THEN** no account is made, no email is sent and the form says the HireLoop is invite-only

#### Scenario: A provider sign-in that is not invited
- **WHEN** someone who is not on the list or approved signs in with Google for the first time
- **THEN** they are signed out and /login says the HireLoop is invite-only

#### Scenario: Invited after being refused
- **WHEN** someone refused with Google is added to the list and signs up with email
- **THEN** the account is created as for anyone else

#### Scenario: Approved from the waitlist
- **WHEN** an admin approves a waitlist request and that person signs up
- **THEN** the account is created with no change to the settings and no restart

### Requirement: An invite-only HireLoop has a waitlist
On an invite-only HireLoop the marketing pages SHALL offer Join the Waitlist to a signed-out visitor in place of the sign-up buttons, and a way to create an account for someone already approved. The form SHALL ask for an email and a reason. Its answer SHALL be the same whether or not the email is already known, and requests SHALL be limited for each address and each network. On a HireLoop open to everyone the sign-up buttons SHALL stay.

#### Scenario: A visitor joins
- **WHEN** a signed-out visitor sends an email and a reason
- **THEN** the form asks them to open the link in their email

#### Scenario: The email already asked
- **WHEN** the same email is sent again with another reason
- **THEN** the answer is the same and the first request is unchanged

#### Scenario: A signed-in visitor
- **WHEN** a signed-in user opens the home page
- **THEN** it shows Open HireLoop and no waitlist button

#### Scenario: A flood from one network
- **WHEN** one network sends more requests than its daily limit
- **THEN** its further requests are refused and requests from other networks are still taken

#### Scenario: Sign-up is open to everyone
- **WHEN** `SIGNUP_ALLOWED_EMAILS` is empty
- **THEN** the pages show the sign-up buttons and the API takes no waitlist request

### Requirement: A waitlist request needs a confirmed email
Where the stack can send mail, a waitlist request SHALL stay out of the waiting list until the person opens the emailed link and confirms. The link SHALL work once, within 7 days. A flood of requests SHALL clear the oldest unconfirmed ones and SHALL NOT close the form.

#### Scenario: The email is confirmed
- **WHEN** someone opens the emailed link and presses Confirm My Email
- **THEN** their request waits for an admin with the reason they wrote

#### Scenario: Someone else's email
- **WHEN** a stranger asks to join with another person's email
- **THEN** the request stays unconfirmed and that person can still join with their own reason

#### Scenario: Too many confirm emails in a day
- **WHEN** the day's limit of confirm emails is reached
- **THEN** new requests are kept as unconfirmed and an admin can approve them

### Requirement: The bot check belongs to one form on one site
Where Turnstile keys are set, sign-up, sign-in and the waitlist SHALL accept only a token made by that same form on this site's own hostname.

#### Scenario: A token from another form or site
- **WHEN** a request carries a token made by a different form or on a different hostname
- **THEN** it is refused and nothing is saved

### Requirement: The bot check fits its page
Where Turnstile keys are set, the check on sign-up, sign-in and the waitlist SHALL be light on a light page and dark on a dark one, whatever the computer's own setting, and as wide as the form. On the waitlist it SHALL show only when the visitor has something to press.

#### Scenario: A light page on a dark computer
- **WHEN** a person whose computer is set to dark opens sign-in, sign-up or the waitlist
- **THEN** the check is light, as the page is

#### Scenario: The waitlist check passes by itself
- **WHEN** Cloudflare needs nothing from the visitor
- **THEN** the waitlist popup shows no check and the request still carries its token

### Requirement: The provider buttons say what the page does

The provider buttons SHALL say "Sign up with" and the provider name on /signup, and "Continue with" and the provider name on /login.

#### Scenario: Opening the sign-up page
- **WHEN** a visitor opens /signup with Google on
- **THEN** the button says "Sign up with Google"

#### Scenario: Opening the login page
- **WHEN** a visitor opens /login with Google on
- **THEN** the button says "Continue with Google"

### Requirement: Easy passwords are refused

HireLoop SHALL refuse a new password that is common or easy to guess, or that is easy to guess once the person's name, email and "hireloop" are taken out of it, on sign-up, on the reset page and in Settings. The message SHALL say how to choose a better one. The check SHALL run on HireLoop's own server and send the password nowhere. A password set before SHALL keep working.

#### Scenario: A common password
- **WHEN** a person signs up with "password123" or "P@ssw0rd2027"
- **THEN** no account is made and the form says the password is too easy to guess

#### Scenario: The person's own name
- **WHEN** John Smith changes the password to "JohnSmith99" in Settings
- **THEN** it is refused and the old password stays

#### Scenario: A few random words
- **WHEN** a person signs up with "purple-tiger-lamp"
- **THEN** the password is accepted

#### Scenario: A reset
- **WHEN** a person opens a reset link and types "qwertyuiop"
- **THEN** it is refused and the old password stays
