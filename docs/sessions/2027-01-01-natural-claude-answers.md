# Natural answers from Claude, with fewer steps (2027-01-01)

- Raymond asked why a connected Claude still needs a message, for less friction without an API key, and for answers that read like a person wrote them.
- **Cause of the poor answers:** the writing rules were only in the MCP prompt. Typing the phrase never loads it. They now come back with the pending questions.
- Answers are cleaned (`services/plain_text.py`) and checked (`auto_apply/checks.py`, which only the inherited tools used). A failing one goes back to Claude; `final` overrides, so a wrong flag can't block an answer.
- Raymond picked claude-watermark-remover. Its code was read, not run. Only the hidden-character rules were adapted, as the rest handles images and files. MIT notice in `THIRD_PARTY_NOTICES.md`.
- "Keep answering my HireLoop questions" makes Claude wait for the next forms. Each empty wait still uses a little of the user's Claude plan, hence the stop after ten.
- Streaming the answer into the box was started and dropped (Raymond's call).
- Left: claude.ai's `?q=` link is undocumented, so the note also says the phrase. Claude could learn the user's voice from uploaded cover letters; not built. The Settings text "Drafts the empty ones" still doesn't say Claude needs a message.
- Ports: none. No website or app screen changed.
