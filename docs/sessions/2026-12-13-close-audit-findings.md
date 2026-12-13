# 2026-12-13: closing the audit's open findings

## What changed

- Raymond asked to fix every finding the codebase audit
  (`docs/audit-2026-12-13.md`) had left for his decision. The OpenSpec
  proposal `close-audit-findings` lists each fix.

## Decisions

- The cloud edge opens only the Auth paths a browser needs. The web app and
  the API reach Auth on the internal network, so sign-in, refresh and the
  admin API never needed the public edge. The stack's own gateway is
  unchanged: it is bound to 127.0.0.1.
- Containers lose the instance metadata service. Nothing in a container used
  it: `deploy.sh` reads SSM and logs in to ECR on the host. On GCP the block
  keeps port 53 open, because Docker's DNS asks the metadata server.
- `FORWARDED_ALLOW_IPS` defaults to the private ranges in compose: the API
  port is published on 127.0.0.1 only, so every peer there is a stack
  container or the host's own proxy. Never `*`.
- A Crawl-delay over 60 s skips the board for the run rather than clamping,
  because every read honours robots.txt.
- Scout's read timeout stays 600 s (the SDK default), since a local model on a
  CPU can take minutes.
- The stack's Ollama keeps thinking off (`none`) when no effort is set;
  hosted models get no effort unless one is set.
- Own-API-key drafts stay outside the daily AI cap, as designed.
- No `.terraform.lock.hcl` was generated: that needs downloading providers.

## Left

- Before the next Terraform run, set `github_repository` in each cloud's
  tfvars (and in `HIRELOOP_TFVARS` for the AWS workflow).
- The extension's jsdom tests and the backend database tests run in CI only.
- An existing GCP VM gets the metadata block at its next boot.
