## Why

Raymond asked for the extension to answer a form's written questions ("Why do you want to work here?") on its own when an AI model is running, either the stack's local model or his own Claude through the MCP server. Until now each question waited for a click on Draft answer or Ask Claude, and the answer went into the form only after Insert.

## What Changes

- New `GET /autofill/ai`: the Settings > AI Models writer, whether the stack's model can answer now (Local AI on and its model on Ollama, or a hosted endpoint), whether the applicant's Claude is connected (a live personal or OAuth token), and drafts left today. It asks no model and counts no use.
- Auto-draft: once the review panel draws, it asks that route and drafts every written question it can type into. It uses the chosen writer when that one can answer, else the other. The local model drafts one question at a time (one daily use each); Claude gets the questions as Ask Claude sends them. Each answer is typed into its box only while the box is empty, marked for review. A draft with a placeholder stays in the panel. With no model, no drafts left, or an error, nothing is drafted and the panel says why.
- A side panel setting, "Draft written answers with my AI model", on by default, turns it off.
- The extension still never submits.

## Impact

- `backend/app/routers/autofill.py`, `backend/app/schemas/autofill.py`, `backend/app/services/models.py`, tests.
- `extension/src/content/panel.js`, `fill.js`, `main.js`, `review.js`, `src/background.js`, `src/popup/*`, tests; the browser harness turns auto-draft off unless a run asks for it.
- Docs: `extension/README.md`, `extension/PRIVACY.md`, the store listing, `docs/ai-models.md`, `docs/claude-mcp.md`.
