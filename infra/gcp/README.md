# Run your own HireLoop on Google Cloud

This folder is Terraform that runs your own HireLoop instance in your own
Google Cloud project. It makes one Compute Engine VM that runs the Compose
stack from `selfhost/`, with its data on a separate disk that is snapshotted
every day. You own the project, the VM and the data. The Deploy (Google
Cloud) workflow only runs in `RLinV1/HireLoop`, so a fork deploys only after
you change that check in `.github/workflows/deploy-gcp.yml`.

It stands alone and does not need anything in `infra/aws/`. How images are
built and deployed to the VM is in [`host/README.md`](host/README.md). This
file covers the Google Cloud side.

## What gets created

- The APIs it needs: Compute Engine, Artifact Registry, Secret Manager, IAM,
  IAM Credentials, Security Token Service, IAP, OS Login and Resource
  Manager, plus Cloud DNS if you use it.
- A small VPC with one subnet. No Cloud NAT.
- Two firewall rules: ports 80 and 443 from anywhere, and port 22 only from
  IAP's range (`35.235.240.0/20`). Nothing else comes in.
- A static external IP.
- One VM (Debian 12, `e2-medium` by default) with Shielded VM on and OS
  Login on. Project-wide SSH keys are blocked. You reach it with
  `gcloud compute ssh --tunnel-through-iap`.
- A 20 GB boot disk and a separate 40 GB `pd-balanced` data disk. The data
  disk is mounted at `/var/lib/docker`, so every Docker image and volume
  (database, uploaded files, models) lives on it.
- A snapshot schedule: a snapshot of the data disk every day, each kept 7
  days. Terraform also takes a last snapshot of the data disk before it
  deletes it (destroy, or a restore), which stays until you delete it.
- One Artifact Registry Docker repository, `hireloop`, with the images
  `hireloop/api` and `hireloop/web`. A cleanup policy keeps the 20 newest
  versions of each.
- One Secret Manager secret, `hireloop-selfhost-env`, with no value. You add
  the stack's `.env` to it yourself (step 5).
- Two service accounts. The VM's own (`hireloop-host`) may pull from the
  repository, read the one secret and write logs and metrics. The deploy
  account (`hireloop-deploy`) may push images and SSH to the VM with sudo
  through IAP.
- A Workload Identity Federation pool and provider for GitHub Actions. Only
  jobs from the repository's `production` environment may act as the deploy
  account. No service account key is stored in GitHub.
- Optional: three A records in a Cloud DNS zone.

Terraform does not create or read any secret value, so the Terraform state
holds no secrets.

### Rough monthly cost

On-demand list prices in us-central1, running all month (730 hours). These
are estimates. Check the Google Cloud pricing pages and calculator for your
region before you rely on them.

| Item | Price | Per month |
|---|---|---|
| VM `e2-medium` | about $0.0335 per hour | $24.46 |
| `pd-balanced`, 20 GB boot + 40 GB data | $0.10 per GB | $6.00 |
| Static external IPv4 address, in use | $0.005 per hour | $3.65 |
| Snapshots, 7 daily, incremental, regional | $0.05 per GB stored | about $0.50 to $2 |
| Artifact Registry storage | first 0.5 GB free, then $0.10 per GB | about $0.20 to $1 |
| Secret Manager | 6 active versions free, then $0.06 each | $0 to $0.10 |
| Cloud Storage state bucket | | under $0.05 |
| Monitoring, with `alert_email` set (see "Monitoring") | $0.06 per million samples | about $0 to $4 |
| IAP TCP forwarding, OS Login, Workload Identity Federation, IAM | | free |
| **Total** | | **about $35 to $37** |

Data sent out to the internet is billed per GB (Premium tier, roughly $0.12
per GB to most places). Personal use is usually a few GB a month. E2 machines
get no sustained use discount. A 1-year committed use discount lowers the VM
line by about a third.

## What you need

- A Google Cloud project with billing turned on. A project of its own for
  HireLoop is best (see Security).
- The `gcloud` CLI, signed in as an owner of the project
  (`gcloud auth login` and `gcloud auth application-default login`).
- Terraform 1.10 or newer.
- A domain you control. You pick one hostname for the app, for example
  `jobs.example.com`. The API is `api.jobs.example.com` and the Supabase
  gateway is `supabase.jobs.example.com`.

If your project is in an organization, its policies can block parts of this
setup. The usual ones are `constraints/compute.vmExternalIpAccess` (no
external IP on VMs) and `constraints/iam.workloadIdentityPoolProviders`.

## One-time setup

Run these from `infra/gcp/` unless a step says otherwise.

### 1. Make the state bucket

```sh
cd bootstrap
terraform init
terraform apply -var project_id=my-hireloop-project
terraform output -raw state_bucket_name
cd ..
```

This makes one Cloud Storage bucket for the main state: versioned, with
uniform bucket-level access and public access prevention enforced. Old state
versions are deleted after 90 days. The bucket's own small state stays in
`bootstrap/terraform.tfstate` on your machine. Keep that file, or import the
bucket again if you lose it.

### 2. Point Terraform at the bucket

```sh
cp backend.hcl.example backend.hcl
# set bucket (from step 1)
terraform init -backend-config=backend.hcl
```

The `gcs` backend locks the state with a lock file in the same bucket.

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

Set `project_id`, `domain` and `github_repository`, the repository whose
GitHub Actions may deploy (`owner/name`). `github_repository` has no default,
so a value copied from someone else's setup never lets their repository's
deploys into your project. Set `dns_managed_zone` if the domain is in a Cloud
DNS zone in the same project.

### 4. Create everything

```sh
terraform apply
```

It takes a few minutes. The first apply may fail once with an error that an
API "has not been used in project" or is still being enabled. Wait a minute
and run `terraform apply` again.

The VM then sets itself up. It mounts the data disk, installs Docker Engine,
the Compose plugin and git from Docker's apt repository, and adds a 2 GB swap
file. Its log is `/var/log/hireloop-bootstrap.log` on the VM.

### 5. Put the stack's `.env` in Secret Manager

The VM reads the whole `selfhost/.env` from the newest version of one secret,
`hireloop-selfhost-env` (`terraform output secret_name`).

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
service (`host/docker-compose.gcp.yml`), because this is how the live
site runs. That turns Local AI off: each user's answers come from their own
Claude over MCP or their own Anthropic or OpenAI key
([`docs/ai-models.md`](../../docs/ai-models.md)), and the Ollama settings in
`.env` go unused. The same file keeps the `ollama` service off, so its image
(several GB) is never pulled. For a private instance that should use your own
model, remove that line and the `ollama` entry, and pick a bigger machine.

Then store it as a new version and delete the copy:

```sh
gcloud secrets versions add "$(terraform output -raw secret_name)" \
  --project "$(terraform output -raw project_id)" \
  --data-file="$ENV_FILE"
rm -f "$ENV_FILE"
```

Run the same command again whenever you change a setting, then deploy again.
Each version you add stays until you disable or destroy it. Destroy old ones
now and then (`gcloud secrets versions destroy <n> --secret hireloop-selfhost-env`),
since only 6 active versions are free.

Keep your own copy of the file in a password manager: without
`POSTGRES_PASSWORD` and `SITE_ACCOUNTS_KEY` a database backup cannot be
opened.

### 6. DNS

With `dns_managed_zone` set, Terraform has made the three A records. Without
it, create them at your DNS host:

```sh
terraform output dns_records
```

All three point at the static IP (`terraform output external_ip`). Caddy on
the VM needs them before it can get HTTPS certificates.

### 7. GitHub

In the repository, open Settings > Environments and create an environment
named `production`. Only jobs in that environment can act as the deploy
service account. Add yourself as a required reviewer and limit it to the
`main` branch.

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

None of these are secrets. Also set the secret `HIRELOOP_ANON_KEY` to
`ANON_KEY` from your `.env`. The **Deploy (Google Cloud)** workflow is
skipped until `GCP_WORKLOAD_IDENTITY_PROVIDER` is set, so nothing runs before
this step. The first deploy is described in [`host/README.md`](host/README.md).

`HIRELOOP_SITE_URL`, `HIRELOOP_API_URL` and `HIRELOOP_SUPABASE_URL` are also
used by the AWS deploy. Run your instance on one cloud at a time from one
repository.

## Reaching the VM

SSH goes through IAP. Your account needs `roles/iap.tunnelResourceAccessor`
and `roles/compute.osAdminLogin`; a project owner has both.

```sh
gcloud compute ssh "$(terraform output -raw instance_name)" \
  --project "$(terraform output -raw project_id)" \
  --zone "$(terraform output -raw zone)" \
  --tunnel-through-iap
sudo tail -n 50 /var/log/hireloop-bootstrap.log
```

To open a port that is not public on your own computer, for example Mailpit
on 8025:

```sh
gcloud compute ssh "$(terraform output -raw instance_name)" \
  --project "$(terraform output -raw project_id)" \
  --zone "$(terraform output -raw zone)" \
  --tunnel-through-iap -- -N -L 8025:127.0.0.1:8025
```

Then open http://localhost:8025.

Debian's `unattended-upgrades` installs security updates by itself. Run
`sudo apt-get upgrade` now and then for the rest. Terraform ignores newer
Debian images, so it never replaces the VM by itself. To move to a fresh VM
on purpose, run `terraform apply -replace=google_compute_instance.host`. The
data disk moves over and keeps your data. Then deploy again.

## Monitoring

Off until you set `alert_email` in `terraform.tfvars`. It adds:

- the Ops Agent on the VM, which sends the API's request times, the VM's CPU,
  memory and disk, and the logs of `api`, `web`, `jobs`, `migrate` and `edge`;
- uptime checks from the internet, every 5 minutes, of the website, the API
  with its database, and Supabase;
- emails to `alert_email` when one of them is down, p95 stays over 5 seconds,
  over 5% of requests fail, memory is over 90% or a disk is over 85% full;
- a **HireLoop** dashboard with all of it (`terraform output dashboard_url`).

To turn it on:

1. Set `alert_email`, then read `terraform plan`. It must change the VM in
   place, never replace it. Then `terraform apply`.
2. Install the agent now instead of at the next restart. On the VM, run
   `sudo google_metadata_script_runner startup`.
3. Deploy again (Actions > Deploy (Google Cloud) > Run workflow), so
   `deploy.sh` gives the agent `host/ops-agent.yaml`.
4. Check that `systemctl status "google-cloud-ops-agent*"` on the VM is
   healthy, and that the dashboard fills within a few minutes.
5. In Logs Explorer, check that only those five containers send logs. A line
   from `storage` or `db` means the `untagged` filter in `host/ops-agent.yaml`
   does not work: stop the agent until it does.

**Cost** (Google's prices, 2026-12-28): request times are billed at $0.06 per
million samples, up to about $4 a month with 100 busy route and result pairs.
Logs are free up to 50 GiB a month, the VM's numbers up to 150 MiB, and uptime
checks up to a million runs (this makes about 160,000). Alerts are free until
at least 2027-09-01, then $0.35 a month for each metric they read.

With `https_source_ranges` limited to your own address, or a Cloudflare rule
that blocks bots, the uptime checks can't get in and report the site as down.

To turn it off, empty `alert_email` and apply, then run
`sudo apt-get remove google-cloud-ops-agent` on the VM.

## Backups and restore

Every day at 05:00 UTC (`snapshot_time`) a snapshot of the data disk is
started, and each is kept for 7 days (`snapshot_retention_days`). The
snapshot is taken while the stack runs. Postgres recovers from it the same
way it recovers after a power cut. For a second, application-level copy, use
the `pg_dump` steps in `selfhost/README.md` ("Backups") on the VM.

The snapshots hold everything on the data disk. They do not hold the `.env`,
which is in Secret Manager and in your own copy. Snapshots outlive the disk:
deleting the disk leaves them in place until you delete them.

### Restore from a snapshot

1. Find the snapshot:

   ```sh
   gcloud compute snapshots list --filter="labels.backup=hireloop" \
     --sort-by=~creationTimestamp --format="table(name,creationTimestamp,diskSizeGb)"
   ```

2. Stop the VM, so the old disk is detached cleanly:

   ```sh
   gcloud compute instances stop "$(terraform output -raw instance_name)" \
     --zone "$(terraform output -raw zone)"
   ```

3. Build a new data disk from it. This deletes the current data disk, but
   Terraform first takes a last snapshot of it, named
   `hireloop-data-final-<date>-<time>`:

   ```sh
   terraform apply -replace=google_compute_disk.data -var data_disk_snapshot=<snapshot-name>
   ```

4. Start the VM again. It mounts the restored disk at boot.

   ```sh
   gcloud compute instances start "$(terraform output -raw instance_name)" \
     --zone "$(terraform output -raw zone)"
   ```

`data_disk_snapshot` is read only when the disk is made, so later applies
without it leave the disk alone.

## Tearing it down

```sh
terraform destroy
```

This deletes the VM, the data disk, the network, the static IP, the
repository with its images, the empty secret, the service accounts and the
Workload Identity pool. Some things stay and keep costing a little until you
delete them yourself:

- the last snapshot of the data disk that destroy takes
  (`gcloud compute snapshots list --filter="name~^hireloop-data-final"`), and
  the daily snapshots (`gcloud compute snapshots list --filter=labels.backup=hireloop`);
- the state bucket. `bootstrap/` protects it from `destroy`. Delete it in the
  console when you are sure.

The secret's versions go with the secret. A deleted Workload Identity pool is
kept for 30 days and its ID cannot be reused in that time, so to set up
again sooner, pick another `name`.

## Security

- Only ports 80 and 443 are open to the internet. Port 22 is open only to
  IAP, so SSH needs a Google sign-in with IAM access to this VM. Postgres,
  Mailpit and the other services bind to 127.0.0.1 on the VM.
- Containers can't reach the metadata server. The startup script rejects
  TCP from Docker's networks to `169.254.169.254` (port 53 stays open for
  DNS), so no container can take the VM's service account token and read
  the `.env` in Secret Manager. Only the host needs that token: `deploy.sh`
  reads the secret and logs in to Artifact Registry on the VM itself.
  `sudo iptables -S DOCKER-USER` shows the rule. A VM made before the rule
  gets it at its next boot, or at once with
  `sudo google_metadata_script_runner startup`.
- OS Login is on and project-wide SSH keys are blocked, so SSH access is
  granted and removed through IAM. Shielded VM (secure boot, vTPM, integrity
  monitoring) is on.
- Secrets live only in Secret Manager, never in Terraform state, in the
  startup script or in GitHub. Only the VM's service account may read the
  secret. Project owners can still grant themselves access, which is one
  reason to use a project of its own.
- The deploy service account can push images and run commands as root on
  the VM. Only GitHub jobs in the `production` environment of
  `github_repository` can use it, so protect that environment with a
  required reviewer and the `main` branch rule. Its SSH and IAP rights are on
  this one VM only.
- `CONNECTOR_LOOPBACK_REDIRECTS=false` turns off the loopback sign-in
  redirect of the Claude connection, which is meant for a stack on your own
  computer, not one that strangers can reach.

## Who can sign up

Anyone who can open the site can make an account, unless you set
`SIGNUP_ALLOWED_EMAILS` in the `.env`: the emails that may sign up, separated
by commas (`@example.com` invites a whole domain). The API checks it for email
and Google sign-up alike. Taking an email off the list does not close an
account that exists. With the list set, the home page shows a waitlist, and an
admin (`HIRELOOP_ADMINS`, or someone they made one) approves people on the
Admin page, which lets them sign up at once with no new deploy. GoTrue's own sign-up switch must stay on, because turning
it off also blocks the first Google sign-in (`docs/auth.md`). To keep the
instance to yourself at the network level, set
`https_source_ranges` in `terraform.tfvars` to your own address, for example
`["203.0.113.7/32"]`, and apply. Port 80 stays open so Let's Encrypt can
renew certificates; it only redirects. If your address changes, update the
list and apply again.

For an instance open to others, use real SMTP, so each account has to
confirm its email. For the bot check, add a Cloudflare Turnstile widget for the
site's hostname. Set its site key as the GitHub variable `TURNSTILE_SITE_KEY`
and its secret key in the `.env` as `TURNSTILE_SECRET_KEY`, then deploy. Set
both or neither: with the secret alone, every sign-up and sign-in is refused.

## Cloudflare in front (optional)

Cloudflare's proxy hides the VM's address and filters traffic, and Cloudflare
Access can ask for an emailed code before the site opens. Caddy already takes
the visitor's address from Cloudflare (`host/Caddyfile`), and believes that
header only from Cloudflare's own ranges.

Cloudflare's free certificate covers the domain and one level below it. Use
the bare domain for the app (`example.com`, with `api.example.com` and
`supabase.example.com`). With the app on `jobs.example.com`,
`api.jobs.example.com` is two levels down, and browsers refuse it once the
proxy is on unless you buy Advanced Certificate Manager.

1. Add the domain to Cloudflare and point its nameservers there. Create the
   three A records as **DNS only** and run the first deploy, so Caddy gets its
   certificates.
2. Set SSL/TLS to **Full (strict)**. Leave "Always Use HTTPS" off: Caddy
   redirects by itself, and Let's Encrypt needs plain HTTP to renew.
3. Turn the proxy on for the three records.
4. Let only Cloudflare reach port 443: set `https_source_ranges` to the IPv4
   ranges at https://www.cloudflare.com/ips-v4 and apply. Do this after step 3,
   or the site stops answering.
5. For Access, protect the app's hostname only. The extension and the Claude
   connection call `api.`, and email links open `supabase.`; neither can pass
   Access's sign-in page. `SIGNUP_ALLOWED_EMAILS` covers those. Add a second
   Access application for `/.well-known/acme-challenge/` on the app's hostname
   with a **Bypass** policy, or its certificate cannot renew.

Access also locks out the Android, iPhone and desktop apps. They open any
other host in the phone's or computer's own browser, so Access's sign-in never
reaches the app. If you use the apps, skip Access and rely on
`SIGNUP_ALLOWED_EMAILS`.

With Access on, the deploy's check of `/login` sees Access's redirect, so it no
longer proves the web app is up. The container health checks still do.
When Cloudflare changes its ranges, update both Caddyfiles and
`https_source_ranges`.
