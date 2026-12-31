# website-theme Specification

## Purpose

Lets a person use the whole website in a light or a dark theme, following
their own pick or their computer.

## Requirements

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

### Requirement: Labels stay readable in both themes

A label drawn on a fill that changes with the theme SHALL change with it, so it keeps its contrast in light and in dark. A fill that turns light in the dark theme SHALL NOT carry a fixed white label.

#### Scenario: The Waiting chart's tooltip in dark

- **WHEN** a student on the dark theme points at a column of the Home page's Waiting chart
- **THEN** its tooltip prints dark words on a light fill, readable as in the light theme

### Requirement: Words are readable in both themes
The website's app screens SHALL keep words at a contrast of 4.5:1 or more against what they sit on, in the light and the dark palette, including white words on a filled button. A focus ring SHALL hold 3:1 against the page.

#### Scenario: A brand-coloured link in dark mode
- **WHEN** the website is dark
- **THEN** links, initials and selected tabs in the brand colour hold 4.5:1

#### Scenario: A filled button in dark mode
- **WHEN** the website is dark
- **THEN** the white label on a brand or green button holds 4.5:1, at rest and under the pointer

### Requirement: Signed-out pages and onboarding follow the theme
The landing page, the sign-in and sign-up pages and onboarding SHALL draw in the theme the person picked, light until they pick. Each SHALL have a button in its top bar, or in the landing page's menu on a phone, that switches between Light and Dark and keeps the pick for the whole website.

#### Scenario: Switching on the landing page
- **WHEN** a visitor presses Use Dark Theme on the landing page and then opens Create Account
- **THEN** both pages draw dark

#### Scenario: Onboarding after a dark sign-up
- **WHEN** a student whose pick is Dark reaches onboarding
- **THEN** it draws dark, with its words at a contrast of 4.5:1 or more

#### Scenario: The first visit
- **WHEN** a visitor who never picked a theme opens the landing page on a computer set to dark
- **THEN** it draws light

### Requirement: Dark pages have depth and bright words
In the dark palette, the website SHALL draw words on a card at 15:1 or more for headings, 12:1 for body copy, 9:1 for secondary lines and 7:1 for coloured words. A card SHALL hold 1.15:1 or more against the page, a row 1.15:1 against its card, and a card's edge 2:1 against the card.

#### Scenario: Home in dark mode
- **WHEN** a student on the dark theme opens Home
- **THEN** each card stands out from the page, each match row stands out from its card, and the company and date line reads at 7:1 or more on the row

### Requirement: Light pages show where a section ends
In the light palette, a line inside a card SHALL hold between 1.45:1 and 1.6:1 against the card, and a card's edge between 1.75:1 and 2:1 against the card and the page. Every tile and every job row on Home SHALL have that edge. An empty day in Home's activity chart SHALL be fainter than a line.

#### Scenario: Home in light mode
- **WHEN** a student on the light theme opens Home
- **THEN** each number tile, Top Matches, the profile and Activity has an edge that can be seen against the page

#### Scenario: Jobs in Top Matches
- **WHEN** a student on the light theme looks at Top Matches
- **THEN** each job sits in its own bordered row

### Requirement: The signed-in top bar switches the theme
The signed-in top bar SHALL have a button to the right of the notifications bell that switches between Light and Dark and keeps the pick. On a phone-width window the button MAY step out, and Appearance in the account menu SHALL still offer System, Light and Dark.

#### Scenario: Switching from the bar
- **WHEN** a student on the light theme presses Use Dark Theme beside the bell
- **THEN** the page turns dark at once and stays dark after a reload
