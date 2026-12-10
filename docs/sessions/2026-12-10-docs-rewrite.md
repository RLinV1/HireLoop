# 2026-12-10: docs rewritten from scratch for HireLoop

## What changed
- **Every markdown doc was rewritten from scratch** for HireLoop: the root
  `CLAUDE.md`, `GLOSSARY.md`, every folder `CLAUDE.md`/`AGENTS.md`, `docs/`,
  `docs/adr/`, `frontend/docs/`, `scraper/docs/`, `selfhost/` and
  `extension/README.md`. About 2.8 MB of markdown became about 0.5 MB. Each new
  doc describes what the code does now plus the rules and lessons that still
  matter; history, status logs and ticket chronology were dropped. The old
  text stays in git history if a detail is missing.
- **19 docs deleted** as unrelated to HireLoop: WorkIt's desktop app and its
  Windows port and test framework, the Cloudflare hosting ADR, Infisical
  secrets, the GitHub Actions scrape plan, the Jira skill config
  (`docs/agents/`), `GLOSSARY-MAP.md`, marketing home page reviews, the
  connector directory submission, SES bulk email, fill reports, the shared UI
  design and two superseded plans.
- **ADRs renumbered** 0001 to 0008 after two were removed.
- Root `CLAUDE.md`: no Jira, Conventional Commits, no AI credit in commits or
  PRs, the clean-room rule, self-hosting only, a dated session note per
  session.

## Decisions
- Runtime model prompts were not touched: `backend/app/auto_apply/type_guides/*.md`,
  `backend/app/apply_prompts/answering/**` (its `README.md` is read by
  `guides.py` as a prompt) and test fixtures.
- Earlier session notes kept as written (one Jira reference removed).
- WorkIt appears only as the credit and in code identifiers (`workit_scraper`).

## Code facts the rewrite found (not fixed; code, not docs)
- **Job alert email uses AWS SES** (`services/email.py`, off while
  `SES_FROM_EMAIL` is empty). Plain SMTP for it is listed as open.
- **Hosting leftovers in code**: `cf:*`, `worktree` and `env` scripts in
  `package.json`, `frontend/open-next.config.ts`, `wrangler*.jsonc`,
  `frontend/scripts/env.mjs` and `new-worktree.mjs`, `backend/vercel.json`,
  `backend/cloudflare/`, `backend/Dockerfile`, the `VERCEL` check in
  `next.config.ts`, `scraper/discovery_pr.py` and `domain_pr.py`.
- **WorkIt names left in code**: compose project and image names,
  `WORKIT_*` env vars, `SMTP_SENDER_NAME=WorkIt`, the API title in
  `main.py`, the `(landing)/docs/mcp` page, the legal pages, code comments
  with ticket numbers.
- Inert upstream features (desktop download, `/apply-app`, extension rules,
  fill reports, `ApplyEngine` bucket) are still in the code.
- `AI_TAILOR_CAP` is not enforced (`routers/tailor.py` has the check
  commented out).

## Not verified
- Helpers did not read every line of the three largest old files
  (`frontend/CLAUDE.md` 393 KB, `frontend/docs/screens.md` 375 KB,
  `backend/CLAUDE.md` 186 KB); a rule from them may be missing. Check git
  history for the old text when a rule seems absent.
- No link checker beyond relative Markdown links (all resolve).

## Merged with PRs 1, 2 and 4
The rewrite was first written against main before the jobs refresh, Gmail
notifications and Claude MCP PRs merged. After they landed, main was merged
into this branch with the rewrite kept, and their facts were folded in: the
`jobs` service (scrape at start and every `JOBS_REFRESH_HOURS`, keywords from
local Ollama only, robots.txt always honoured, `label_headings.py` on Ollama),
Gmail notifications (`docs/gmail-notifications.md`, `gmail_connections`,
`GMAIL_ENCRYPTION_KEY`) and the Claude MCP server (`docs/claude-mcp.md`, Ask
Claude, personal tokens, the stdio bridge). `docs/scraper_gh_action/` stays
deleted.

## How to pick up
A code cleanup thread can take the "Code facts" list above. Keep each folder's
`CLAUDE.md` in step with code changes.
