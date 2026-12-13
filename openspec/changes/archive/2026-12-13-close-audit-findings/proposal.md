## Why

The 2026-12-13 codebase audit left findings that needed Raymond's decision.
He asked to fix all of them.

## What Changes

- Edge: the cloud Caddy sites let browsers reach only the Auth paths they
  need (email-change verify, OAuth authorize and callback, health); the rest
  of `/auth/v1` answers 404. HTTP/3, which no firewall opened, is off. API and
  Auth hostnames refuse framing.
- Cloud hosts: containers can no longer reach the instance metadata service
  (AWS hop limit 1; a Docker firewall rule on GCP). The deploy role may cancel
  a timed-out command. `github_repository` has no default. GCP's data disk
  takes a final snapshot before it is destroyed.
- CI: every third-party action is pinned by commit SHA, with Dependabot
  keeping the pins current. Release and scrape workflows get least-privilege
  tokens, and the weekly release merge checks the pull request's branch,
  author and head.
- API: forwarded client addresses are believed only from configured proxy
  hops (`FORWARDED_ALLOW_IPS`), not from any caller. The uninstall survey
  sends the edge's address, not `cf-connecting-ip`. `httpx2` is no longer
  imported directly.
- Scraper and logos: a Crawl-delay over 60 s skips the board for the run;
  the logo step's robots.txt read goes through the same checked, pinned
  connection as the logo.
- Scout: model calls time out (connect 10 s, read 600 s, configurable); the
  email pattern runs in linear time; the job posting is sent as a delimited
  user message, never in the system prompt; reasoning effort is sent only
  when set (the stack's Ollama still gets `none`).
- Extension: page scripts can't reach extension storage; Forget server
  removes every host permission it granted; session-storage updates are
  serialized.
- Web app: the `/company` gate no longer skips paths ending in an image
  extension; `/design-kit` is dev only; the proxy no longer runs on
  `company-logos` and `practice`.
- Self-host: Ollama image pinned; `.mcp.json` pins `shadcn`.

## Capabilities

### Modified Capabilities

- `extension-autofill`: Forget server removes every permission it granted;
  page scripts cannot reach extension storage.

## Impact

`infra/`, `.github/`, `selfhost/`, `backend/`, `scraper/`, `scout/`,
`extension/`, `frontend/src/proxy.ts`, `frontend/src/app/design-kit/`,
`frontend/src/app/uninstalled/actions.ts`, docs and CLAUDE.md files.
Before the next Terraform run, `github_repository` must be set in each
cloud's tfvars.
