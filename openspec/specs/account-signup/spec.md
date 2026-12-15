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
After sign-up, HireLoop SHALL tell the user to open the confirmation email when
one is needed, and SHALL tell them to sign in when the stack sends none. The
answer SHALL be the same whether or not the email already has an account.

#### Scenario: A confirmation email is needed
- **WHEN** the user signs up on a stack that confirms accounts by email
- **THEN** the page says "Check Your Inbox"

#### Scenario: The stack sends no confirmation email
- **WHEN** the user signs up on a stack with `AUTH_AUTOCONFIRM=true`
- **THEN** the page says they can sign in now and links to sign-in
