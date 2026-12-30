# notification-emails Specification

## Purpose

How HireLoop emails a person about their own applications: who sends it, and when.

## Requirements

### Requirement: A server with its own address sends the notification emails

When the operator set a notification address and a mail server, HireLoop SHALL send notification emails from that address to the person's sign-in email, and SHALL NOT send them from the person's Gmail. The live site SHALL use its support address. Without that address, HireLoop SHALL send them only from a Gmail the person connected for sending.

#### Scenario: The live site

- **WHEN** an application is submitted and the person turned on Application Submitted
- **THEN** an email goes from the support address to their sign-in email

#### Scenario: A self-hosted server without the address

- **WHEN** the person connected their Gmail for notifications
- **THEN** the email goes from their Gmail to the same address

### Requirement: Notification emails are off until turned on

On a server that sends the emails itself, each kind (submitted, needs input, error) SHALL have its own switch, off until the person turns it on. A person who already chose their kinds with Gmail SHALL keep those choices. One person SHALL get at most 20 of these emails a day by default, and an address that bounced or complained SHALL get none.

#### Scenario: A new account

- **WHEN** a new person's application is submitted
- **THEN** no email is sent

#### Scenario: Past the cap

- **WHEN** a person already got 20 notification emails today
- **THEN** no more are sent that day
