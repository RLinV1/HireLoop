## Why

Raymond wants boilerplate so anyone can run their own HireLoop on their own
AWS account or Google Cloud project, with
infrastructure as code and automatic deploys, and the repo has no workflow
that runs its tests.

## What Changes

- `infra/aws/`: Terraform for one Amazon Linux 2023 EC2 instance that runs
  the existing Compose stack, a separate encrypted data disk with daily
  snapshots, an Elastic IP, ECR repositories for the api and web images, an
  instance role, optional Route 53 records, and GitHub OIDC roles for deploy
  and plan. `infra/aws/bootstrap/` makes the state bucket.
- `infra/gcp/`: the same shape on Google Cloud: one Compute Engine VM, a
  data disk with a daily snapshot schedule, Artifact Registry, a Secret
  Manager secret for the `.env`, and Workload Identity Federation for
  GitHub. `infra/gcp/host/` holds its Compose override and deploy script.
- `infra/aws/host/`: a Compose override that uses the ECR images and adds a
  Caddy edge for HTTPS, and the deploy script SSM runs on the instance.
- `.github/workflows/ci.yml`: backend, scout, scraper, extension, frontend
  and Terraform checks, plus gitleaks, dependency audits and a Trivy config
  scan.
- `.github/workflows/deploy.yml`: on a green CI run for main, builds and
  pushes the images, deploys through SSM and checks health. Manual runs
  deploy or roll back any commit.
- `.github/workflows/deploy-gcp.yml`: the same deploy for Google Cloud,
  through an IAP SSH tunnel. Skipped until its variables are set.
- `.github/workflows/infra.yml`: `terraform plan` on pull requests that
  change `infra/aws/`, posted as a comment. No workflow applies Terraform.
- Deploy and plan are skipped until the owner sets the AWS variables, so
  forks and a repo without AWS see no failures.

Out of scope: any hosted HireLoop. This is the owner's own instance, the
same as any self-host.

Pull request type: `feat(deploy)`.

## Capabilities

### New Capabilities

None (`skip_specs: true`): deploy tooling and CI only. The app behaves the
same.

### Modified Capabilities

None.

## Impact

`infra/aws/`, `infra/gcp/`, `.github/workflows/ci.yml`, `deploy.yml`,
`deploy-gcp.yml`, `infra.yml`, `backend/tests/test_resume_parser.py` (import order),
`CLAUDE.md`, `docs/sessions/`.
