## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Pages drawn for white stay light
**Reason**: These pages now have a dark palette and a switch of their own.
**Migration**: None. A browser with no pick still draws them light.
