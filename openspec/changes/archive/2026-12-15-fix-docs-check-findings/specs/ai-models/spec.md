## ADDED Requirements

### Requirement: ChatGPT signs in to the MCP connector
The connector's OAuth server SHALL register ChatGPT's own callbacks (`https://chatgpt.com/connector_platform_oauth_redirect` and `https://chatgpt.com/connector/oauth/<id>`) as it does Claude's, and SHALL refuse any redirect URI that only looks like them. The consent page SHALL name ChatGPT when the code goes back to chatgpt.com.

#### Scenario: ChatGPT connects
- **WHEN** ChatGPT registers with its per-connection callback and the student presses Allow
- **THEN** ChatGPT gets a token and reaches the MCP server

#### Scenario: A look-alike callback
- **WHEN** a client registers `https://chatgpt.com.evil.example/connector/oauth/abc` or a ChatGPT callback with a query or fragment
- **THEN** the registration is refused

### Requirement: The MCP setups keep the token out of command lines
The Claude Desktop config that Settings > AI Models and the extension popup show SHALL pass the personal MCP token in the entry's `env` and SHALL NOT put it in `args`. The Claude Code command they show SHALL NOT contain the token; it SHALL read the token at a prompt that does not echo it.

#### Scenario: Copying the config
- **WHEN** a student makes a token and copies the Claude Desktop config
- **THEN** `env` holds `HIRELOOP_TOKEN` and `args` name the variable with no value

#### Scenario: Running the Claude Code command
- **WHEN** a student copies the Claude Code command and pastes the token at its prompt
- **THEN** the command in the shell's history names `$HIRELOOP_TOKEN` and not the token
