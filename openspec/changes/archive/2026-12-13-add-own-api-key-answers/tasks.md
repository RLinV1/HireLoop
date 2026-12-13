## 1. Server

- [x] 1.1 `HIRELOOP_HOSTED`: Local AI off and its routes 409 on the live site
- [x] 1.2 `ai_keys` table, sealing, provider check, `PUT/DELETE .../ai/key`
- [x] 1.3 Drafts with the user's key ahead of other writers, no daily cap; 409 on the live site without one
- [x] 1.4 Tests: `tests/test_ai_keys.py`, route tests in `test_ai_settings.py` and `test_autofill_helper.py`

## 2. Extension

- [x] 2.1 Panel picks the user's key first and says so in its notes
- [x] 2.2 Tests in `test/auto-draft.test.js`

## 3. Web app

- [x] 3.1 Your Own API Key section; Local AI hidden on the live site

## 4. Docs

- [x] 4.1 ai-models, claude-mcp, extension README and PRIVACY, selfhost env example
