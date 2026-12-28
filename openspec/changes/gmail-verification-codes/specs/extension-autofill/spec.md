## ADDED Requirements

### Requirement: An emailed code is filled while an account is created
With Fill Verification Codes From Gmail on, after HireLoop fills a Create Account form with the saved account, the extension SHALL look for the emailed code in that tab, on the same hostname, within 15 minutes, while the page shows one empty code box. It SHALL ask every 5 seconds for at most 2 minutes and fill one code for each sign-up. It SHALL type only a code whose email matches the page.

#### Scenario: The site emails a code
- **WHEN** the page shows a code box after the form was filled and the site's email arrives
- **THEN** the code is filled and the panel names the sender

#### Scenario: The person types in the code box
- **WHEN** the person types in the code box while the extension waits for a code
- **THEN** it stops looking, and a reload does not start it again

#### Scenario: The page reloads
- **WHEN** the page reloads after a code was filled, or after the 2 minutes
- **THEN** HireLoop does not look again by itself

#### Scenario: Two companies on one hiring system
- **WHEN** HireLoop signs up at two companies on the same hiring system within 15 minutes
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

### Requirement: An emailed code is never saved
The extension SHALL NOT save an emailed code, nor collect it as an answer to the form, whoever typed it.

#### Scenario: The person types or pastes the code
- **WHEN** a code box holds a code and the form's answers are saved
- **THEN** the code is not among them, and an ordinary answer such as a code sample link still is

### Requirement: The envelope checks Gmail once for each press
The panel's top bar SHALL have an envelope that checks the last 15 minutes of Gmail once for each press. It SHALL fill only a code whose email matches the page. Otherwise, or when the page has no box to fill, the panel SHALL show the code, its sender and Copy. It SHALL NOT press Verify. The envelope SHALL show only to a signed-in person whose server offers codes.

#### Scenario: The code matches the page
- **WHEN** the person presses the envelope on a page with an empty code box and the site's email holds a code
- **THEN** the code is filled and the panel names the sender

#### Scenario: The code is from another sender
- **WHEN** the code's email does not match the page
- **THEN** nothing is typed, and the panel shows the code, its sender and Copy

#### Scenario: No code
- **WHEN** no email of the last 15 minutes holds a code
- **THEN** the panel says so

#### Scenario: The switch is off
- **WHEN** the person presses the envelope with the switch off
- **THEN** the panel says which setting to turn on, and the page's address is not sent

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden

### Requirement: Verify is pressed only in Auto Apply's tabs
After the automatic fill of a code, the extension SHALL press Verify only in a tab Auto Apply opened, once for each tab and site, with Submit for me and Create Accounts for Me both on, read fresh. The form SHALL ask for nothing but the code and have exactly one Verify button. It SHALL NOT press with a CAPTCHA or a password box, or while the person is typing.

#### Scenario: A queued job's code form
- **WHEN** Auto Apply's tab holds a form with only the filled code and one Verify button, and both settings are on
- **THEN** Verify is pressed once

#### Scenario: A tab the person opened
- **WHEN** the code is filled in a tab Auto Apply did not open
- **THEN** Verify is left to the person

#### Scenario: The form asks for more
- **WHEN** the form also has another box to fill in, a password box or a CAPTCHA
- **THEN** nothing is pressed
