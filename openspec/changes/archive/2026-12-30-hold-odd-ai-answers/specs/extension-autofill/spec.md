## ADDED Requirements

### Requirement: An odd AI answer is never sent without a person
With Submit Without Review on, Auto Apply SHALL NOT press Submit, or a Workday step's Save and Continue, while the form holds an answer HireLoop AI wrote with a link, an email address, a phone number or 12 words in a row copied from the page. The question's own words SHALL NOT count as copied. Text the person typed SHALL NOT be checked.

#### Scenario: A posting puts a link in the answer
- **WHEN** a queued form is filled and HireLoop AI's answer holds a web address
- **THEN** nothing is pressed, and the job says to check the answer and press Submit

#### Scenario: An answer names a library
- **WHEN** HireLoop AI's answer says ASP.NET or Socket.IO
- **THEN** it is not held for that

## MODIFIED Requirements

### Requirement: A Ready tab says why it was not submitted
With Submit for me on, a Ready queue tab whose Submit is left to the applicant SHALL say why in the toolbar badge title, the side panel, `run/status` and the web app's Auto Apply page: `submit_captcha` for a bot check on the form, `submit_answers` for answers HireLoop AI wrote that wait for the applicant, `submit_odd` for an answer of its own that looks off, `submit_prefilled` for required answers the page filled in by itself. It SHALL say so too when the bot check appears after the fill.

#### Scenario: An AI answer holds a link
- **WHEN** a queued form is filled completely with Submit Without Review on, and HireLoop AI's answer holds a link
- **THEN** the tab stays Ready and says to check the answer and press Submit

#### Scenario: A reCAPTCHA badge
- **WHEN** a queued form is filled completely and has a reCAPTCHA
- **THEN** the tab stays Ready and says the site has a CAPTCHA and the applicant presses Submit
