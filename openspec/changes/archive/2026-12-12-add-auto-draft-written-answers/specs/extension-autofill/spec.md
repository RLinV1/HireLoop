## ADDED Requirements

### Requirement: Written questions are drafted on their own when an AI model is running
After a fill, when the user's AI model can answer, the side panel SHALL
draft every written question the extension can type into, and SHALL type
each answer into its box only while that box is empty, marked for review. It
SHALL use the writer chosen in Settings > AI Models when that one can answer,
else the other one. The extension SHALL never submit the application.

#### Scenario: Local model running
- **WHEN** the user fills a form with an empty written question and the stack's local model is running
- **THEN** the side panel drafts the answer, types it into the question's box, marks it for review, and the form is not submitted

#### Scenario: Claude as the writer
- **WHEN** the user's writer is My Claude and Claude is connected to the MCP server
- **THEN** the written questions go to Claude, and each answer goes into its empty box when Claude saves it

#### Scenario: The box already has text
- **WHEN** a written question's box already holds text
- **THEN** the drafted answer is shown in the side panel and the box keeps its text

#### Scenario: A draft with a placeholder
- **WHEN** a drafted answer holds a placeholder such as [name]
- **THEN** it stays in the side panel for the user to fix and insert, and the box stays empty

#### Scenario: No model running
- **WHEN** neither the local model nor Claude can answer
- **THEN** nothing is drafted and the side panel says no AI model is running

#### Scenario: No drafts left today
- **WHEN** the local model is the only writer and the daily draft limit is used up
- **THEN** nothing is drafted and the side panel says no drafts are left today

#### Scenario: Turned off
- **WHEN** the user unticked "Draft written answers with my AI model" in the side panel
- **THEN** written questions are drafted only when the user presses Draft answer or Ask Claude
