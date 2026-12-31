# claude-connector Specification

## Purpose

The MCP server a user adds to their own Claude: what its tools read and save in HireLoop, and what each tool tells the client about itself. Notes: `docs/claude-mcp.md`.

## Requirements

### Requirement: A connector tool says when it replaces saved data
Each tool of HireLoop's MCP server SHALL say whether it only reads. A tool that replaces what it saved before SHALL say that it is destructive, so the client can ask the user first.

#### Scenario: A second cover letter
- **WHEN** an MCP client lists the tools
- **THEN** `save_cover_letter`, which replaces the form's earlier letter, is marked destructive

#### Scenario: A read
- **WHEN** an MCP client lists the tools
- **THEN** `get_my_profile` is marked read-only
