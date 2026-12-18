## ADDED Requirements

### Requirement: A sign-in typed on a Create Account form is saved
After HireLoop fills a Create Account form, it SHALL save the email and password in the form when the user presses the site's own button and they differ from what it filled. It SHALL replace the password of a sign-in saved for the same site and email, and add a new one for another email. It SHALL save nothing before that press or while the password boxes differ.

#### Scenario: The user types another email and password
- **WHEN** the user replaces the filled email and password and presses Create Account
- **THEN** the new sign-in is saved beside the old one and is filled first on that site's Sign In form

#### Scenario: The user types another password only
- **WHEN** the user keeps the email, types a new password in both boxes and presses Create Account
- **THEN** the saved sign-in holds the new password
