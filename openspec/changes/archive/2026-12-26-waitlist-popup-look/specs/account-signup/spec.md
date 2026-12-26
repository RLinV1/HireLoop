## ADDED Requirements

### Requirement: The bot check fits its page
Where Turnstile keys are set, the check on sign-up, sign-in and the waitlist SHALL be light on a light page and dark on a dark one, whatever the computer's own setting, and as wide as the form. On the waitlist it SHALL show only when the visitor has something to press.

#### Scenario: A light page on a dark computer
- **WHEN** a person whose computer is set to dark opens sign-in, sign-up or the waitlist
- **THEN** the check is light, as the page is

#### Scenario: The waitlist check passes by itself
- **WHEN** Cloudflare needs nothing from the visitor
- **THEN** the waitlist popup shows no check and the request still carries its token
