## ADDED Requirements

### Requirement: The Android website tabs open a PDF the website shows in a frame
When a frame in a website tab shows a `blob:` file of the website's own origin, such as View Resume's PDF, or the view hands one to its downloads, the Android app SHALL read it from the page, save it to the phone's Downloads and open a PDF in the phone's PDF app. It SHALL take the file only as the answer to its own ask, from the website's origin and main frame, within a minute and once.

#### Scenario: View Resume
- **WHEN** the user taps View on a sent resume in the Documents tab
- **THEN** the PDF is saved to Downloads and opens in the phone's PDF app, or the app says no app on the phone opens PDFs

#### Scenario: A file the app didn't ask for
- **WHEN** a script posts a file with a token the app never gave
- **THEN** nothing is saved
