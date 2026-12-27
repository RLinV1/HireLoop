## ADDED Requirements

### Requirement: The landing page's phone menu opens under the bar
On a phone the landing page's menu SHALL open straight under the top bar, which keeps its logo and a button that closes the menu. The bar SHALL fit a window 320 pixels wide. On an invite-only site a phone's bar SHALL have no Join the Waitlist button; the page itself has it.

#### Scenario: Opening the menu
- **WHEN** a visitor presses Menu on a phone
- **THEN** the list opens under the bar, the page behind it dims, and the same button closes it

#### Scenario: A small phone
- **WHEN** an invite-only site's landing page opens in a window 320 pixels wide
- **THEN** the logo and Menu are both whole, and Join the Waitlist is in the page below
