## REMOVED Requirements

### Requirement: The MCP setups keep the token out of command lines
**Reason**: The setups are no longer shown. One copied prompt replaces them.
**Migration**: "One copied prompt connects Claude" keeps the token out of command lines.

## ADDED Requirements

### Requirement: One copied prompt connects Claude
Settings > AI Models and the extension panel's Settings SHALL each offer one Copy Prompt button for Claude. It SHALL copy a prompt that holds the server address, a personal token and the steps for each Claude app. The screen SHALL NOT show the prompt or the token. The prompt SHALL tell Claude Code to edit its config file and never to put the token in a terminal command, and a Claude Desktop entry SHALL pass the token in `env`, never in `args`.

#### Scenario: Copy the prompt
- **WHEN** a student presses Copy Prompt beside Claude
- **THEN** a token is made, the whole prompt is on the clipboard, and neither shows on the screen

#### Scenario: Press again
- **WHEN** the student presses Copy Prompt again before leaving the screen
- **THEN** the same prompt is copied and its token keeps working

#### Scenario: The token was stopped elsewhere
- **WHEN** another screen replaced or revoked the token and the student presses Copy Prompt again
- **THEN** a new token is made and the new prompt is copied

#### Scenario: A server with a public https address
- **WHEN** the server has a public https address
- **THEN** the prompt sends the Claude app to Add custom connector and names no Docker command

### Requirement: One copied prompt connects ChatGPT
The same two screens SHALL offer a Copy Prompt button for ChatGPT that copies the server address and the steps to connect, with no token. On a server without a public https address they SHALL say why instead of showing the button.

#### Scenario: Copy ChatGPT's prompt
- **WHEN** a student presses Copy Prompt beside ChatGPT
- **THEN** the prompt is copied and no token is made

#### Scenario: A server on this computer
- **WHEN** the server's address is on localhost
- **THEN** the ChatGPT row says it needs a server with a public https address
