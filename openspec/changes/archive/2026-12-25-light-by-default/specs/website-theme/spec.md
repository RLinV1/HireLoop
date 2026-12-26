## MODIFIED Requirements

### Requirement: The website has a light and a dark theme

The website SHALL draw its app screens light in a browser until the student makes a pick. It SHALL draw them in a dark palette when the student picks Dark, or picks System on a computer set to dark, and SHALL keep the pick in the browser. Inside HireLoop's own apps, no pick SHALL mean System.

#### Scenario: No pick on a dark computer

- **WHEN** a student who never picked a theme opens the website in a browser on a computer set to dark
- **THEN** the page draws light

#### Scenario: No pick in an app on a dark phone

- **WHEN** a student who never picked a theme opens a website tab in the phone app on a phone set to dark
- **THEN** the page draws dark, like the app around it

#### Scenario: System follows the computer

- **WHEN** the pick is System and the computer switches to dark
- **THEN** the open page turns dark without a reload

#### Scenario: A pick outlasts a reload

- **WHEN** the student picks Light on a computer set to dark and reloads
- **THEN** the page draws light from the first paint

### Requirement: Pages drawn for white stay light

The landing page, the sign-in and sign-up pages and onboarding SHALL stay light whatever the pick.

#### Scenario: Signed out on a dark computer

- **WHEN** a visitor on a computer set to dark opens the landing page
- **THEN** it draws in its light palette

#### Scenario: Onboarding after sign-up

- **WHEN** a student whose pick is Dark reaches onboarding
- **THEN** it draws light, like the sign-up page before it
