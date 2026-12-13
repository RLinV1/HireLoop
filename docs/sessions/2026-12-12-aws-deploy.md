# 2026-12-12: AWS deploy with Terraform, CI and CD

## What changed

- `infra/aws/` Terraform runs the Compose stack on one EC2 instance, with
  images in ECR, secrets in SSM Parameter Store and deploys through SSM Run
  Command. `infra/aws/README.md` has setup, cost and teardown.
- `infra/aws/host/` holds the Compose override (ECR images, Caddy HTTPS
  edge) and `deploy.sh`. `infra/aws/host/README.md` explains a deploy.
- `infra/gcp/` is the same setup on Google Cloud (Compute Engine VM,
  Artifact Registry, Secret Manager, Workload Identity Federation, deploys
  over an IAP SSH tunnel). `infra/gcp/README.md`.
- New workflows: CI (`ci.yml`), Deploy (`deploy.yml`), Deploy (Google
  Cloud) (`deploy-gcp.yml`), Infra plan (`infra.yml`).
- CI runs `scripts/fetch_tectonic.py` before pytest: 132 resume PDF tests
  fail without Tectonic.

## Decisions and why

- One instance running the existing Compose file, not ECS or EKS: the stack
  (GoTrue, Storage, Caddy gateway, Postgres with Supabase roles) is built for
  Compose, and one box costs about $40 a month in us-east-1.
- No SSH: port 22 stays closed; SSM Session Manager and Run Command instead.
- GitHub OIDC roles, no long-lived AWS keys. The deploy role trusts only the
  `production` environment. The plan role trusts only the `plan`
  environment (give it a required reviewer, since a pull request can edit
  the workflow), reads only what the configuration manages instead of the
  whole account, and is denied the stack's SSM parameters.
- Anyone who can reach the site can sign up, and GoTrue's sign-up switch
  must stay on for Google sign-in. `https_ingress_cidrs` (AWS) and
  `https_source_ranges` (Google Cloud) limit port 443 to chosen addresses;
  port 80 stays open for Let's Encrypt.
- Terraform is never applied by a workflow. The owner applies from his own
  machine; pull requests get a plan comment.
- The selfhost `.env` lives in one SSM SecureString that the owner writes.
  Terraform state holds no secrets.
- Images are built in CI (the web image bakes in the anon key and site URL),
  so the small instance never runs a Next.js build.

## What is left

- Raymond keeps this as boilerplate for anyone who wants to deploy; he is
  not deploying it himself. Nothing has been applied on either cloud.
- Dependency audits report advisories already on main (Python packages);
  the upkeep work owns those upgrades. Next.js is upgraded in its own PR.
- Not yet applied on AWS. Setup steps are in `infra/aws/README.md`.
- Terraform was not run in the session (not installed); CI's terraform job
  runs fmt and validate. Commit `.terraform.lock.hcl` after the first init.
- The backend pytest job now passes on GitHub (it needed Tectonic).
- The plan role's read list was written by hand and has not run against a
  real account. If a plan fails with `AccessDenied`, add that read action.

## How to pick up

Read `infra/aws/README.md`, then `infra/aws/host/README.md`.
