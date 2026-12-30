# Connect an AI with one copied prompt

## Why

Connecting Claude took a token, a terminal command and a JSON file, all shown as raw text. The command did not run in PowerShell, and the panel offered a Docker setup on the live site, where it cannot work. ChatGPT had no option in the panel. The review's footer also said HireLoop never submits, which Submit for Me makes untrue.

## What Changes

- Connect Your AI replaces the setups in the extension panel and in Settings > AI Models: one Copy Prompt button for Claude, one for ChatGPT.
- The prompt is never shown. Claude's holds the token, so the token passes through the user's Claude chat (Raymond's call, 2026-12-28).
- The review's footer says when HireLoop submits.

## Impact

- `extension/src/popup/`, `extension/src/content/panel.js`, `frontend/src/app/(seeker)/settings/ai/`, wording in `backend/app/connector/stdio.py`.
- No schema change. Tokens already made keep working.
