## MODIFIED Requirements

### Requirement: The user's own submit is tracked as Applied
After the user fills a page with the extension, the extension SHALL watch
for the user's own press of a submit control on it, and SHALL never press
one itself. When the page then shows that the application went in, the
extension SHALL add the job to the user's applications tracker at the
Applied stage, with its company, title, posting link and the date, once
per submit, unless the user turned off "Track my applications and save my
answers".

#### Scenario: A thank-you after the user's submit
- **WHEN** the user presses "Submit application" on a filled form and the page then says "Thank you for applying"
- **THEN** the job is on the user's tracker as Applied, dated today

#### Scenario: A confirmation page loads
- **WHEN** the user's submit loads the hiring system's confirmation page (such as Greenhouse's `/confirmation`)
- **THEN** the job of the form they submitted, at the form's posting link, is tracked as Applied

#### Scenario: The submit fails
- **WHEN** the user presses Submit and the page shows an error instead of a confirmation
- **THEN** nothing is tracked

#### Scenario: Words that were already there
- **WHEN** the form page already said "application submitted" before the user pressed Submit
- **THEN** those words alone track nothing

#### Scenario: The job is already on the tracker
- **WHEN** the user submits a job they saved earlier, or one that is In Progress
- **THEN** that application moves to Applied and no second one is added

#### Scenario: Auto-track turned off
- **WHEN** the user unticked "Track my applications and save my answers" in the side panel
- **THEN** pressing Fill puts nothing on the tracker, a confirmed submit sends nothing to the server, and no answers are saved

#### Scenario: Submit fails on a page whose help text mentions submitting
- **WHEN** the form page says "once you've successfully submitted your application" in its help text, the user presses Submit, and the page stays on the form with an error
- **THEN** nothing is tracked, no answers are saved and no notice is sent, however many times the tab is read again

#### Scenario: Another site's frame on the page
- **WHEN** an ad or widget from another site on the form page says "You've successfully applied" after the user pressed Submit
- **THEN** those words track nothing

#### Scenario: A thank-you after help text
- **WHEN** the form page already had such help text and, after the user's submit, it also says "Thank you for applying"
- **THEN** the job is tracked as Applied

