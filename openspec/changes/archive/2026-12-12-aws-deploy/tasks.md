## 1. Terraform

- [x] 1.1 State bucket bootstrap and S3 backend with native locking
- [x] 1.2 VPC, security group (80 and 443 only), EC2 with IMDSv2, Elastic IP
- [x] 1.3 Data disk mounted at /var/lib/docker, daily snapshots kept 7 days
- [x] 1.4 ECR repositories, instance role, GitHub OIDC deploy and plan roles
- [x] 1.5 Optional Route 53 records and outputs for the GitHub settings

## 1b. Google Cloud

- [x] 1b.1 VM, data disk, snapshot schedule, Artifact Registry, Secret Manager
- [x] 1b.2 Workload Identity Federation deploy account, IAP-only SSH
- [x] 1b.3 Host override, deploy script and Deploy (Google Cloud) workflow

## 2. Host

- [x] 2.1 Compose override with ECR images and a Caddy HTTPS edge
- [x] 2.2 Deploy script run through SSM

## 3. Workflows

- [x] 3.1 CI: tests, lint, Terraform validate, gitleaks, audits, Trivy
- [x] 3.2 Deploy on green CI for main, manual deploy and rollback
- [x] 3.3 Terraform plan comment on infra pull requests
- [x] 3.4 CI installs Tectonic so resume PDF tests compile

## 4. Docs

- [x] 4.1 `infra/aws/README.md` and `infra/aws/host/README.md`
- [x] 4.2 Root `CLAUDE.md` layout and docs list
- [x] 4.3 Session note in `docs/sessions/`
