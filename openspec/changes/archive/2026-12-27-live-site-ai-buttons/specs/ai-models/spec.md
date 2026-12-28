## ADDED Requirements

### Requirement: The live site's writing goes to the connected AI
When `HIRELOOP_HOSTED` is on, Tailor My Resume and Write Cover Letter SHALL leave the work for the user's own Claude or ChatGPT, whatever writer is saved, and SHALL say what to tell it and where to connect it. Tailor SHALL read the posting's keywords without a model there.

#### Scenario: A cover letter on the live site
- **WHEN** a user who never picked a writer presses Write Cover Letter
- **THEN** a waiting letter is made for their Claude or ChatGPT

#### Scenario: Tailoring on the live site
- **WHEN** a user tailors a resume to a posting nobody has tailored to before
- **THEN** the keywords show and the run waits for their Claude or ChatGPT

#### Scenario: A self-hosted stack whose model is down
- **WHEN** the live-site setting is off and the local model does not answer
- **THEN** the user is told so, as before
