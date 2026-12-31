# Run your own HireLoop on AWS

This folder is Terraform that runs your own HireLoop instance on your own AWS
account. It makes one EC2 host that runs the Compose stack from `selfhost/`,
with its data on a separate disk that is snapshotted every day. You own the
account, the host and the data. The Deploy workflow only runs in `RLinV1/HireLoop`, so a fork deploys only
after you change that check in `.github/workflows/deploy.yml`.

How images are built and deployed to the host is in
[`host/README.md`](host/README.md). This file covers the AWS side.

## What gets created

- A small VPC: one public subnet in one zone, an internet gateway and a route
  table. No NAT gateway.
- One EC2 instance (Amazon Linux 2023, `t3.medium` by default) with an
  Elastic IP. No key pair and no SSH. You reach it with SSM Session Manager.
- A security group that lets in ports 80 and 443 only.
- An encrypted 20 GB root disk and an encrypted 40 GB data disk. The data
  disk is mounted at `/var/lib/docker`, so every Docker volume (database,
  uploaded files, models) lives on it.
- A Data Lifecycle Manager policy: a snapshot of the data disk every day,
  7 kept.
- Two ECR repositories, `hireloop-api` and `hireloop-web`, that keep the last
  20 images each.
- IAM: the host's role (Session Manager, pulling images, reading its own SSM
  parameters), and two roles that GitHub Actions signs in to with OIDC: a
  deploy role and a read-only plan role. No AWS keys are stored in GitHub.
- Optional: three DNS records in a Route 53 zone.

Terraform does not create or read any secret. You put the stack's `.env` in
SSM Parameter Store yourself (step 5), so the Terraform state holds no
secrets.

### Rough monthly cost

On-demand prices in us-east-1, running all month (730 hours). These are
estimates. Check the AWS pricing pages for your region.

| Item | Price | Per month |
|---|---|---|
| EC2 `t3.medium` | $0.0416 per hour | $30.37 |
| EBS gp3, 20 GB root + 40 GB data | $0.08 per GB | $4.80 |
| Public IPv4 address (the Elastic IP) | $0.005 per hour | $3.65 |
| Snapshots, 7 daily, incremental | $0.05 per GB of changed data | about $0.50 to $2 |
| ECR storage, two repositories | $0.10 per GB | about $0.30 to $1 |
| S3 state bucket | | under $0.05 |
| SSM parameter (Advanced tier only if the `.env` is over 4 KB) | $0.05 | $0 to $0.05 |
| Session Manager, OIDC, IAM, Data Lifecycle Manager | | free |
| **Total** | | **about $40 to $42** |

Data sent out to the internet is free up to 100 GB a month per account, and
$0.09 per GB after that. The host uses `standard` CPU credits by default, so
it never bills extra CPU time; it slows down instead under sustained load.
Set `cpu_credits = "unlimited"` to let it burst, which can add cost. A 1-year
Savings Plan lowers the EC2 line by about a third.

## What you need

- An AWS account. A dedicated account for HireLoop is best (see Security).
- AWS CLI v2, signed in with an administrator for the setup steps.
- Terraform 1.10 or newer.
- The [Session Manager plugin](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html)
  for the AWS CLI.
- A domain you control. You pick one hostname for the app, for example
  `jobs.example.com`. The API is `api.jobs.example.com` and the Supabase
  gateway is `supabase.jobs.example.com`.

## One-time setup

Run these from `infra/aws/` unless a step says otherwise.

### 1. Make the state bucket

```sh
cd bootstrap
terraform init
terraform apply
terraform output -raw state_bucket_name
cd ..
```

This makes one S3 bucket for the main state: versioned, encrypted, private,
and HTTPS only. Its own small state stays in `bootstrap/terraform.tfstate` on
your machine. Keep that file, or import the bucket again if you lose it.

### 2. Point Terraform at the bucket

```sh
cp backend.hcl.example backend.hcl
# set bucket (from step 1) and region
terraform init -backend-config=backend.hcl
```

State locking uses a lock file in the same bucket (`use_lockfile`). No
DynamoDB table is needed.

`.terraform.lock.hcl`, here and in `bootstrap/`, pins the provider's exact
version and its checksums for Linux, macOS and Windows. `init` refuses any
other build. To raise the provider, run this in the folder and commit the file:

```sh
terraform init -upgrade -backend=false
terraform providers lock -platform=linux_amd64 -platform=linux_arm64 -platform=darwin_amd64 -platform=darwin_arm64 -platform=windows_amd64
```

### 3. Fill in your settings

```sh
cp terraform.tfvars.example terraform.tfvars
```

Set `domain`, `state_bucket_name` and `github_repository`, the repository
whose GitHub Actions may deploy (`owner/name`). `github_repository` has no
default, so a value copied from someone else's setup never lets their
repository's deploys into your account. Set `route53_zone_id` if the domain is
in Route 53. If your account already has a GitHub Actions OIDC provider, set
`create_github_oidc_provider = false`.

### 4. Create everything

```sh
terraform apply
```

It takes a few minutes. The host then sets itself up: it installs Docker,
the Compose plugin and git, and mounts the data disk. After the first apply,
copy `terraform output -raw availability_zone` into `terraform.tfvars` as
`availability_zone`, so the host and its data disk never move.

### 5. Put the stack's `.env` in SSM

The host reads the whole `selfhost/.env` from one SSM SecureString parameter,
`/hireloop/selfhost-env` (`terraform output ssm_env_parameter_name`).

Make fresh secrets on your own machine, then copy the file somewhere private
outside the repository:

```sh
sh ../../selfhost/supabase/generate-keys.sh
umask 077
ENV_FILE="$(mktemp)"
cp ../../selfhost/.env "$ENV_FILE"
terraform output app_url api_url supabase_url
```

Edit `$ENV_FILE` and set these lines, with the addresses from the outputs:

```sh
SITE_URL=https://jobs.example.com
API_PUBLIC_URL=https://api.jobs.example.com
SUPABASE_PUBLIC_URL=https://supabase.jobs.example.com
CONNECTOR_LOOPBACK_REDIRECTS=false
```

Also pick how sign-up email is sent. Mailpit is not reachable from the
internet, so new accounts cannot open their confirmation link there. Set up
real SMTP as `selfhost/README.md` ("Email") describes.

New accounts always need the emailed link here: the host's Compose file sets
`AUTH_AUTOCONFIRM=false` whatever the `.env` says, so sign-up does not work
until SMTP does. To choose who may sign up, set `SIGNUP_ALLOWED_EMAILS`
("Who can sign up").

The host's Compose file sets `HIRELOOP_HOSTED=true` for the API and the jobs
service (`host/docker-compose.aws.yml`), because this is how the live
site runs. That turns Local AI off: each user's answers come from their own
Claude over MCP or their own Anthropic or OpenAI key
([`docs/ai-models.md`](../../docs/ai-models.md)), and the Ollama settings in
`.env` go unused. The same file keeps the `ollama` service off, so its image
(several GB) is never pulled. For a private instance that should use your own
model, remove that line and the `ollama` entry, and pick a bigger machine.

Then store it and delete the copy:

```sh
aws ssm put-parameter \
  --name "$(terraform output -raw ssm_env_parameter_name)" \
  --type SecureString \
  --tier Intelligent-Tiering \
  --value "file://$ENV_FILE" \
  --overwrite
rm -f "$ENV_FILE"
```

`Intelligent-Tiering` uses the free Standard tier when the file fits in 4 KB
and the Advanced tier ($0.05 a month) when it does not. Run the same command
again whenever you change a setting. Keep your own copy of the file in a
password manager: without `POSTGRES_PASSWORD` and `SITE_ACCOUNTS_KEY` a
database backup cannot be opened.

Job-alert email through SES does not work on this host. The API would take
SES rights from the instance role, but the role has none, and containers
cannot reach the role at all (Security, metadata hop limit). Leave
`SES_FROM_EMAIL` empty.

### 6. DNS

With `route53_zone_id` set, Terraform has made the three A records. Without
it, create them at your DNS host:

```sh
terraform output dns_records
```

All three point at the Elastic IP (`terraform output public_ip`).

### 7. GitHub

In the repository, open Settings > Environments and create an environment
named `production`. Only jobs in that environment can use the deploy role.
Add yourself as a required reviewer and limit it to the `main` branch.

Then set the repository variables (Settings > Secrets and variables >
Actions > Variables) from:

```sh
terraform output github_settings
```

With the GitHub CLI and `jq`, in one go:

```sh
terraform output -json github_settings \
  | jq -r 'to_entries[] | "\(.key) \(.value)"' \
  | while read -r key value; do gh variable set "$key" --body "$value"; done
```

The plan workflow also reads `HIRELOOP_TFVARS`: set it to the contents of
your `terraform.tfvars`, which holds no secrets
(`gh variable set HIRELOOP_TFVARS < terraform.tfvars`). It must include
`github_repository`, which has no default, or the plan fails.

None of these are secrets. Also set the secret `HIRELOOP_ANON_KEY` to
`ANON_KEY` from your `.env`, and create a second environment named `plan`
for the read-only plan role ([`host/README.md`](host/README.md)). The first
deploy is described there too.

## Reaching the host

There is no SSH. Open a shell with Session Manager:

```sh
aws ssm start-session --target "$(terraform output -raw instance_id)"
sudo -i
tail -n 50 /var/log/hireloop-bootstrap.log
```

To open a port that is not public on your own computer, for example Mailpit
on 8025:

```sh
aws ssm start-session --target "$(terraform output -raw instance_id)" \
  --document-name AWS-StartPortForwardingSession \
  --parameters '{"portNumber":["8025"],"localPortNumber":["8025"]}'
```

Then open http://localhost:8025.

Keep the operating system patched with `dnf upgrade` in a session. Terraform
ignores newer AMIs and changes to the setup script, so it never replaces the
host by itself. To move to a fresh host on purpose, run
`terraform apply -replace=aws_instance.host`. The data disk moves over and
keeps your data. Then update `HIRELOOP_INSTANCE_ID` in GitHub and deploy
again.

## Backups and restore

Every day at 05:00 UTC (`snapshot_time`) a snapshot of the data disk is taken,
and the last 7 are kept (`snapshot_retain_count`). The snapshot is taken while
the stack runs. Postgres recovers from it the same way it recovers after a
power cut. For a second, application-level copy, use the `pg_dump` steps in
`selfhost/README.md` ("Backups") in a session.

The snapshots hold everything on the data disk. They do not hold the `.env`,
which is in SSM and in your own copy.

### Restore from a snapshot

1. Find the snapshot:

   ```sh
   aws ec2 describe-snapshots --owner-ids self \
     --filters Name=tag:Backup,Values=hireloop \
     --query 'sort_by(Snapshots,&StartTime)[].[SnapshotId,StartTime]' \
     --output table
   ```

2. Build a new data disk from it. This stops the host, swaps the disk and
   takes a last snapshot of the old disk first:

   ```sh
   terraform apply -replace=aws_ebs_volume.data -var data_volume_snapshot_id=snap-0123456789abcdef0
   ```

3. Start the host again. It mounts the restored disk at boot.

   ```sh
   aws ec2 start-instances --instance-ids "$(terraform output -raw instance_id)"
   ```

`data_volume_snapshot_id` is read only when the disk is made, so later applies
without it leave the disk alone.

## Tearing it down

```sh
terraform apply -var ecr_force_delete=true   # lets destroy delete repositories that hold images
terraform destroy
```

This deletes the host, the data disk, the network, the repositories and the
roles. Some things stay and keep costing a little until you delete them
yourself:

- the last snapshot of the data disk that destroy takes, and the daily
  snapshots (EC2 > Snapshots, tag `Backup = hireloop`);
- the SSM parameter: `aws ssm delete-parameter --name /hireloop/selfhost-env`;
- the state bucket. `bootstrap/` protects it from `destroy`. Empty it (all
  versions) and delete it in the S3 console when you are sure.

## Security

- No SSH and no port 22. Only 80 and 443 are open. Postgres, Mailpit and the
  other services bind to 127.0.0.1 on the host.
- The instance metadata service needs IMDSv2 tokens, and its hop limit is 1,
  so only the host can get a token. A container's request goes through
  Docker's bridge, one hop more, so no container can take the instance role
  and read the `.env` in SSM. Nothing in a container needs the role:
  `deploy.sh` reads SSM and logs in to ECR on the host. Keep it at 1. Both
  disks are encrypted.
- Secrets live only in SSM as a SecureString, never in Terraform state, in
  the setup script or in GitHub.
- The deploy role can push images and run shell commands as root on the
  host. Only jobs in the `production` environment can use it, so protect that
  environment with a required reviewer and the `main` branch rule.
- The plan role is read-only and trusts only jobs in the `plan` environment,
  which should have you as a required reviewer. It reads only what this
  configuration manages, can write only the state lock file, and is denied
  the `/hireloop/` SSM parameters and `kms:Decrypt`.
- SSM's default key lets anyone in the account who may call
  `ssm:GetParameter` read the `.env`. In a dedicated account that is only you
  and the host.
- `CONNECTOR_LOOPBACK_REDIRECTS=false` turns off the loopback sign-in
  redirect of the Claude connection, which is meant for a stack on your own
  computer, not one that strangers can reach.

## Who can sign up

Anyone who can open the site can make an account, unless you set
`SIGNUP_ALLOWED_EMAILS` in the `.env`: the emails that may sign up, separated
by commas (`@example.com` invites a whole domain). With the list set, the home
page shows a waitlist, and an admin approves people on the Admin page
(`HIRELOOP_ADMINS`), with no new deploy. GoTrue's own sign-up switch
must stay on, because turning it off also blocks the first Google sign-in
(`docs/auth.md`). For Cloudflare in front, follow `infra/gcp/README.md`
("Cloudflare in front") with `https_ingress_cidrs`. To keep the instance to
yourself at the network level, set
`https_ingress_cidrs` in `terraform.tfvars` to your own address, for example
`["203.0.113.7/32"]`, and apply. Port 80 stays open so Let's Encrypt can
renew certificates; it only redirects. If your address changes, update the
list and apply again.

For an instance open to others, use real SMTP, so each account has to
confirm its email. For the bot check, add a Cloudflare Turnstile widget for the
site's hostname. Set its site key as the GitHub variable `TURNSTILE_SITE_KEY`
and its secret key in the `.env` as `TURNSTILE_SECRET_KEY`, then deploy. Set
both or neither: with the secret alone, every sign-up and sign-in is refused.
