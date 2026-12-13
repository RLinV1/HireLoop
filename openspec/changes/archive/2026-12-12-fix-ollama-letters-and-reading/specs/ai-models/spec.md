## ADDED Requirements

### Requirement: Local model room and time
The system SHALL run the stack's Ollama with a context window that fits its largest prompts, and SHALL give a resume reading on the stack's Ollama enough time on a CPU before falling back to the rules.

#### Scenario: A long resume fits
- **WHEN** a 16-role resume is read on the stack's Ollama
- **THEN** the reply is not cut off by a 4,096-token context

#### Scenario: Unset wait scale on the stack's Ollama
- **WHEN** `RESUME_MODEL_WAIT_SCALE` is unset and the reading model is the stack's Ollama
- **THEN** the reading waits twelve times the hosted wait before the rules read the resume

#### Scenario: A set wait scale wins
- **WHEN** `RESUME_MODEL_WAIT_SCALE` is 3
- **THEN** every reading model waits three times as long

### Requirement: Professional local cover letters
The system SHALL lay out a cover letter the local model writes like a professional template, around a body of 300 to 400 words.

#### Scenario: The letter's frame
- **WHEN** the local model writes a letter for a job at Initech
- **THEN** the saved letter opens with the user's name and contact line, the date, "Hiring Manager" and Initech, then "Dear Hiring Manager,", and ends with "Sincerely," and the user's name, each once

#### Scenario: A short body is asked for again
- **WHEN** the model's body is under 250 words
- **THEN** the model is asked once more and the body nearer the range is kept

#### Scenario: The user's word limit
- **WHEN** the user sets a word limit of 150 on the letter
- **THEN** the model is told never to go over 150 words, and a body more than a tenth over it is asked for once more
