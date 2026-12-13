## 1. Edge and cloud hosts

- [x] 1.1 Allowlist the public Auth paths on both cloud Caddyfiles; turn off HTTP/3; refuse framing on API and Auth
- [x] 1.2 Block instance metadata from containers on AWS and GCP
- [x] 1.3 `ssm:CancelCommand`, no default `github_repository`, GCP final disk snapshot

## 2. CI

- [x] 2.1 Pin every third-party action by SHA; Dependabot for actions
- [x] 2.2 Least-privilege tokens in release and scrape workflows; stricter release merge check

## 3. Services

- [x] 3.1 Trusted proxy hops for forwarded addresses (API, uninstall survey)
- [x] 3.2 Crawl-delay ceiling; pinned robots.txt reads for logos
- [x] 3.3 Scout timeouts, linear email pattern, job text as data, reasoning effort only when set

## 4. Extension and web app

- [x] 4.1 Lock extension storage to trusted contexts; Forget server removes permissions; serialized session updates
- [x] 4.2 `/company` gate, dev-only `/design-kit`, proxy matcher

## 5. Docs

- [x] 5.1 Nearest CLAUDE.md and docs; session note
