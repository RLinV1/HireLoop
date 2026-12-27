## ADDED Requirements

### Requirement: The provider buttons say what the page does

The provider buttons SHALL say "Sign up with" and the provider name on /signup, and "Continue with" and the provider name on /login.

#### Scenario: Opening the sign-up page
- **WHEN** a visitor opens /signup with Google on
- **THEN** the button says "Sign up with Google"

#### Scenario: Opening the login page
- **WHEN** a visitor opens /login with Google on
- **THEN** the button says "Continue with Google"
