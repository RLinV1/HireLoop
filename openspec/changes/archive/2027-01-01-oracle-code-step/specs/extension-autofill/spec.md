## MODIFIED Requirements

### Requirement: An emailed code is filled while an account is created
With Fill Verification Codes From Gmail on, after HireLoop fills a Create Account form with the saved account, the extension SHALL look for the emailed code in that tab, on the same hostname, within 15 minutes, while the page shows one empty code box. It SHALL ask every 5 seconds for at most 2 minutes and fill one code for each sign-up. It SHALL type only a code whose email matches the page.

#### Scenario: The site emails a code
- **WHEN** the page shows a code box after the form was filled and the site's email arrives
- **THEN** the code is filled and the panel names the sender's domain

#### Scenario: The person types in the code box
- **WHEN** the person types in the code box while the extension waits for a code
- **THEN** it stops looking, and a reload does not start it again

#### Scenario: The page reloads
- **WHEN** the page reloads after a code was filled, or after the 2 minutes
- **THEN** HireLoop does not look again by itself

#### Scenario: Two sign-ups on one hiring system
- **WHEN** HireLoop signs up in two tabs on the same hiring system within 15 minutes
- **THEN** no code is typed by itself on either page, and the envelope shows the code to copy

#### Scenario: The page moves to another hostname
- **WHEN** the code box is on another hostname than the Create Account form
- **THEN** HireLoop does not look by itself, and the envelope still works

#### Scenario: The switch is off
- **WHEN** HireLoop fills a Create Account form and the switch is off, not offered or cannot be read
- **THEN** the account is filled as usual, the extension waits for no code and asks for none, and the panel shows no waiting line

#### Scenario: The switch was just turned on
- **WHEN** the person turns the switch on and then fills a Create Account form
- **THEN** the extension waits for the code at once

### Requirement: The envelope checks Gmail once for each press
The panel's top bar SHALL have an envelope that checks the last 15 minutes of Gmail once for each press. It SHALL fill only a code whose email matches the page. Otherwise, or when the page has no box to fill, the panel SHALL show the code, its sender's domain and Copy. It SHALL NOT press Verify, except on Oracle's code step as "Verify is pressed only where the person or Auto Apply started" says. The envelope SHALL show only to a signed-in person whose server offers codes.

#### Scenario: The code matches the page
- **WHEN** the person presses the envelope on a page with an empty code box and the site's email holds a code
- **THEN** the code is filled and the panel names the sender's domain

#### Scenario: The code is from another sender
- **WHEN** the code's email does not match the page
- **THEN** nothing is typed, and the panel shows the code, its sender's domain and Copy

#### Scenario: No code
- **WHEN** no email of the last 15 minutes holds a code or a verification link for the page
- **THEN** the panel says so

#### Scenario: The switch is off
- **WHEN** the person presses the envelope with the switch off
- **THEN** the page's address is not sent, Settings > Auto Apply opens in HireLoop, and the panel says to turn on Fill Verification Codes From Gmail there

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden

## ADDED Requirements

### Requirement: Oracle's email step starts a wait for its code
With Fill Verification Codes From Gmail on, after HireLoop fills Oracle's email step on a page under oraclecloud.com, the extension SHALL look for the code as it does after a Create Account form, and fill one code for each step into Oracle's six boxes. The wait SHALL start only from the sender's own tab and address.

#### Scenario: Oracle's code step appears
- **WHEN** HireLoop filled Oracle's email step and the code step appears without a page load
- **THEN** the emailed code is filled one digit in each box

#### Scenario: Another Oracle site
- **WHEN** the tab moves to another /sites/ path on the same host
- **THEN** no code is looked up or typed there

### Requirement: Oracle mail from the tracked company is for its page
On a page under oraclecloud.com the server SHALL treat an email from the company of the applicant's tracked application for that page as for the page. An application is for the page when its posting link has exactly the same host and, when both name one, the same /sites/ path. The company SHALL come from the tracker, never the request, and SHALL be matched on the sender's name or domain, never the subject alone.

#### Scenario: The company sends from its own domain
- **WHEN** a BNY code arrives while the page is the Oracle page of a tracked BNY posting
- **THEN** it is answered as for the page

#### Scenario: Another site or company
- **WHEN** the tracked posting is on another host or site, or the email is from another company
- **THEN** the code is not typed

#### Scenario: Only the subject names the company
- **WHEN** an email names the company in its subject but its sender does not show it
- **THEN** it is not for the page, and the envelope can still show its code

#### Scenario: Two companies on one host
- **WHEN** the applications for the page name more than one company
- **THEN** no email counts as for the page by company

#### Scenario: Another tracked company
- **WHEN** a code comes from a tracked company that is not this page's
- **THEN** only the envelope shows it, and nothing is typed

### Requirement: Verify is pressed only where the person or Auto Apply started
After the fill of a code, the extension SHALL press Verify in a tab Auto Apply opened, once for each tab and site, with the applicant's permission and Submit for me on, read fresh. The form SHALL ask for nothing but the code and have exactly one Verify button. It SHALL NOT press with a CAPTCHA or a password box, or while the person is typing.

#### Scenario: A queued job's code form
- **WHEN** Auto Apply's tab holds a form with only the filled code and one Verify button, and both settings are on
- **THEN** Verify is pressed once

#### Scenario: A tab the person opened
- **WHEN** the code is filled in a tab Auto Apply did not open, on a site other than Oracle's code step
- **THEN** Verify is left to the person

#### Scenario: The form asks for more
- **WHEN** the form also has another box to fill in, another checkbox, a password box or a CAPTCHA
- **THEN** nothing is pressed

### Requirement: Verify is pressed on Oracle's code step after Fill
On Oracle's code step the extension SHALL also press Verify in a tab where the wait for that step started, after the wait or the envelope typed the code, once for each tab and site, while Create Accounts and Sign In for Me allows it. Only a button that says Verify SHALL be pressed. The Keep me signed in box SHALL be left alone and SHALL NOT block the press; any other extra box SHALL.

#### Scenario: Oracle's code step after Fill
- **WHEN** the person pressed Fill on Oracle's email step and the code is filled on the next step
- **THEN** Verify is pressed once

#### Scenario: Nobody pressed Fill
- **WHEN** the envelope types a code on Oracle's code step in a tab where no wait started
- **THEN** Verify is left to the person

## REMOVED Requirements

### Requirement: Verify is pressed only in Auto Apply's tabs
**Reason**: Oracle's code step is now pressed after a Fill too.
**Migration**: See "Verify is pressed only where the person or Auto Apply started".
