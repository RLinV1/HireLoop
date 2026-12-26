## MODIFIED Requirements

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

## ADDED Requirements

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
