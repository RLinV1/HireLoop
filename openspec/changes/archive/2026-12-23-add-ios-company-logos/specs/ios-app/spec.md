## ADDED Requirements

### Requirement: The iOS deck's cards show the company's logo from the user's server

A card in the iOS app SHALL show the company's logo when the user's HireLoop server keeps a bitmap icon for the company's website, and the company's first letter otherwise. The app SHALL fetch logos only from the user's own server, without the session's token, and SHALL ask for each company's logo at most once per session.

#### Scenario: A company the server has an icon for

- **WHEN** the top card's company has a website whose icon the server keeps
- **THEN** the card shows that icon, named "<company> logo" for VoiceOver, in place of the company's letter

#### Scenario: A company with no icon

- **WHEN** the company has no website, the server has no icon for it, or the icon is an SVG
- **THEN** the card shows the company's first letter

#### Scenario: A logo request carries no token

- **WHEN** the app asks the server for a company's logo
- **THEN** the request has no Authorization header
