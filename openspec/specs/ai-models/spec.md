# ai-models Specification

## Purpose

How a user picks where HireLoop's AI runs (Settings > AI Models): the local
Ollama model for each task, and what the page tells the user about it.
Design notes: `docs/ai-models.md`.

## Requirements

### Requirement: Resume reading model choice
The system SHALL let a user choose the local model that reads uploaded
resumes, from any model the stack's Ollama has installed, or the same model
as every other AI feature.

#### Scenario: Pick a custom model
- **WHEN** the user picks `my-reader:latest`, which Ollama has installed
- **THEN** every resume reading asks `my-reader:latest`, and other AI features keep the main model

#### Scenario: Model not installed
- **WHEN** the user picks a model Ollama does not have
- **THEN** the API answers 409 "Download the model first." and nothing changes

#### Scenario: Back to the main model
- **WHEN** the user picks "Same as the main model"
- **THEN** resume reading uses the stack's chosen model again

### Requirement: Who read the resume is shown
The system SHALL tell the user whether AI or the rules read each resume, with
the model's name or the reason the rules read it.

#### Scenario: AI read it
- **WHEN** the model's reading is saved
- **THEN** the note says "Read with AI (<model>)."

#### Scenario: The rules read it
- **WHEN** no model answered
- **THEN** the note says "Read by rules only, because no AI model answered. Check Settings > AI Models."

### Requirement: General model advice
The AI Models page SHALL give model-size advice by hardware tier, not for the
one machine the API runs on.

#### Scenario: Advice text
- **WHEN** the user opens Settings > AI Models
- **THEN** "Which should I use?" names Light, Standard and Strong by memory, with no figure read from the server
