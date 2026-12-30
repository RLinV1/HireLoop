## ADDED Requirements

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
