## 1. ChatGPT sign-in

- [x] 1.1 `_allowed_redirect` takes ChatGPT's stable and per-connection callbacks, whole-string
- [x] 1.2 The consent page and `asker` name ChatGPT for chatgpt.com
- [x] 1.3 Settings > AI Models (live site): add the server URL as a custom connector and sign in

## 2. Token out of argv

- [x] 2.1 Claude Desktop's config in Settings > AI Models passes the token by `env`
- [x] 2.2 The Claude Code command (web app and popup) reads the token with `read -rs` and holds none itself

## 3. Jobs

- [x] 3.1 Date Posted's filter uses `dated_since`, as its counts do
- [x] 3.2 Refresh `backend/data/feed.json`; the coverage test reads a fixed title list

## 4. Hosting line

- [x] 4.1 Terms, Privacy (first paragraph only) and `openspec/config.yaml`

## 5. Checks

- [x] 5.1 Tests: connector registration, ChatGPT sign-in end to end with the MCP client, look-alike callbacks, Desktop config, consent page host names, Date Posted counts against the list
- [x] 5.2 Docs: `backend/CLAUDE.md`, `docs/claude-mcp.md`, `scraper/CLAUDE.md`
- [x] 5.3 Session note in `docs/sessions/`
