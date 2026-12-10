# 2026-12-10: code cleanup (hosting leftovers, HireLoop rename)

## What changed
- **Hosting leftovers removed.** Gone: `cf:*`, `worktree` and `env` npm
  scripts (root and frontend), the `@opennextjs/cloudflare` and `wrangler`
  devDependencies (lockfile regenerated, `npm ci` works), `open-next.config.ts`,
  `wrangler*.jsonc`, `scripts/env.mjs` (Infisical), `scripts/new-worktree.mjs`,
  `backend/vercel.json`, `backend/cloudflare/`, `backend/Dockerfile` (+ its
  dockerignore; `selfhost/api.Dockerfile` replaces it), `[tool.vercel]`, and the
  `VERCEL` checks (images stay `unoptimized`; the request origin reads `Host`
  only). `.claude/` and `.mcp.json` kept: the skills are generic and settings
  only sets attribution off.
- **Rename WorkIt to HireLoop** in user-visible strings, FastAPI title, MCP
  connector name, email/LLM prompt text, extension strings and the compose
  stack. Compose project is `hireloop` and images are `hireloop-api` and
  `hireloop-web` (tag var `HIRELOOP_VERSION`). **Existing volumes named
  `workit_*` are not picked up** by the new project name; nobody runs it in
  production yet, so start fresh (or `docker volume` copy by hand).
- `WORKIT_ADMINS` is now `HIRELOOP_ADMINS` (setting `hireloop_admins`); the old
  name still works through `AliasChoices`.
- `privacy` and `terms` pages are now a short generic self-hosted notice.

## Left named WorkIt, on purpose
- Credits and `LICENSE` (README, copyright), per MIT.
- Identifiers: `workit_scout`, `workit_scraper`, `workit-*` package names,
  table names, cookie and storage keys (`workit:*`), `workit-icon.svg`,
  `workit-app` module files, `apply.workit` mentions in comments.
- Wire protocol names shared with the extension and old apps: headers
  `X-WorkIt-Extension`, `X-WorkIt-Site-Token`, `x-workit-client-ip`, service id
  `workit-autofill`, user-agent tokens `WorkItAutoApply` and `WorkItFrame`,
  `WorkIt-BriefCheck` user agent, `workit-auto-apply://` URL scheme.
- Markdown docs (`CLAUDE.md` files, `docs/`, `GLOSSARY*.md`), left to the docs
  branch. They still mention Cloudflare, Infisical and `WORKIT_ADMINS`.
- `scraper/` (other branch), and email/notice code and its tests, which use
  `workitjobs.ai` as an example `WEB_URL`.
- Comments with KAN numbers; a few leftover Cloudflare/Vercel comments in
  `resume_render`, `hand-over.ts`, `pdf-pages.tsx`.
- The logo: `frontend/src/shared-ui/logo.tsx` draws the word "workit" as SVG
  paths, and `frontend/public/workit-icon.svg` and the favicon carry the old
  mark. They need a new design; the logo's aria-label already says HireLoop.
- Turnstile (Cloudflare CAPTCHA) stays as an optional, off-by-default setting.

## Verified
- `ruff check .` clean; backend `pytest -n4` against the compose stack's
  Postgres: 3136 passed, 131 skipped. Scout tests 73 passed; extension unit
  tests pass.
- Frontend: `npm ci`, typecheck, lint, `npm test` (271 pass), `npm run build`.
- Stack rebuilt under project `hireloop`; `/`, `/login`, `/privacy`, `/terms`
  return 200.

## How to pick up
Docs branch: update the `CLAUDE.md` files that still describe Cloudflare,
Vercel, Infisical and `WORKIT_ADMINS`. Design a new logo.
