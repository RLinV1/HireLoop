## MODIFIED Requirements

### Requirement: The user's own submit is tracked as Applied
After the user fills a page with the extension, the extension SHALL watch
for the user's own press of a submit control on it, and SHALL press one
itself only as Submit for me allows. When the page then shows that the application went in, the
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

## ADDED Requirements

### Requirement: Tick terms boxes ticks only terms, privacy and data-processing boxes

With the applicant's Tick terms boxes setting on (the default), a fill SHALL tick a checkbox whose words only accept the site's terms, its privacy policy or the processing of the applicant's data, SHALL show it in the review as ticked for them, and SHALL report its words to the server. It SHALL NOT tick a box that states a fact about the applicant or a marketing or SMS opt-in.

#### Scenario: A privacy box and a certify box

- **WHEN** a form has "I agree to the privacy policy" and "I certify that my answers are true"
- **THEN** the privacy box is ticked and listed for the application, and the certify box is left for the applicant

#### Scenario: The setting is off

- **WHEN** the applicant turned Tick terms boxes off
- **THEN** no consent box is ticked

#### Scenario: A job site's account form

- **WHEN** the page holds a Create Account or Sign In form with a terms box
- **THEN** no box on that page is ticked, since agreeing there opens an account

### Requirement: Submit for me presses a queued job's one final Submit

With the applicant's Submit for me setting on (the default), Auto Apply SHALL press the Submit of a Ready queue tab once, only when the tab has one frame with a form holding exactly one visible final Submit and no bot check, password box or further steps, checked again just before the press. A press the page does not confirm within 20 seconds SHALL show Needs you.

#### Scenario: A plain one-page form

- **WHEN** a queued job's one-page form is filled with nothing left and has one "Submit application" button
- **THEN** the extension presses it, and the page's thank-you finishes the job as submitted

#### Scenario: A CAPTCHA on the form

- **WHEN** a Ready form has a reCAPTCHA, hCaptcha or Turnstile widget
- **THEN** its Submit is left for the applicant

#### Scenario: The page shows an error

- **WHEN** the pressed form stays on the page without saying the application went in
- **THEN** the tab and the application show Needs you

#### Scenario: A posting page's Apply button

- **WHEN** a page's only button that says Apply sits outside any form, as a posting page's button that opens the form does
- **THEN** it is not the final Submit, and it is never pressed for the applicant

#### Scenario: Submit for me is off

- **WHEN** the applicant turned Submit for me off
- **THEN** every Ready tab waits for the applicant's own Submit
