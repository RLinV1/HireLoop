# Deploying to your own Google Cloud VM

These files run HireLoop on one Compute Engine VM in your own Google Cloud
project. The Terraform in `infra/gcp/` creates the VM, the Artifact Registry
repository, the secret and the service accounts. The files here are what
runs on the VM:

- `deploy.sh` brings one commit of the stack up on the VM.
- `docker-compose.gcp.yml` is a Compose override. It runs the images from
  Artifact Registry and adds `edge`, a Caddy server that serves HTTPS for the
  three public hostnames.
- `Caddyfile` is the config of `edge`. It holds a request for up to 75 seconds
  while a deploy restarts the website or the API, so keep `deploy.sh` replacing
  the API before the rest: both down together lasts longer than that.
  On the Supabase hostname it passes
  Storage and only the Auth paths a browser opens itself; the rest of
  `/auth/v1` answers 404 (`docs/auth.md`, "The public edge").

## How a deploy works

1. A pull request merges to `main`.
2. The **CI** workflow runs on `main`.
3. When CI succeeds, the **Deploy (Google Cloud)** workflow starts. It skips
   this commit when a newer one has passed CI or is still in it, so many
   merges close together make few deploys (`docs/ci.md`, "Skipped deploys").
4. It signs in to Google Cloud with Workload Identity Federation as the
   deploy service account. No key is stored in GitHub.
5. It builds the `api` and `web` images and pushes them to
   `<GCP_ARTIFACT_REGISTRY>/api` and `/web`. Each image gets two tags: the
   commit SHA and `latest`. If both SHA tags already exist, it skips the
   build.
6. It runs `gcloud compute ssh --tunnel-through-iap` to the VM. There it
   checks out that exact commit in `/opt/hireloop/src` and runs
   `sudo bash infra/gcp/host/deploy.sh <sha> <registry> <project>`.
7. `deploy.sh` writes `selfhost/.env` from the newest version of the secret
   `hireloop-selfhost-env`, read as the VM's own service account. It logs in
   to Artifact Registry with a token from the metadata server, pulls the
   images and runs `docker compose up -d --wait`. The `migrate` service
   applies new migrations before the API starts. It never starts the optional
   Grafana stack, and gives the Ops Agent its settings when that is installed.
8. The workflow checks `<HIRELOOP_API_URL>/health`,
   `<HIRELOOP_SITE_URL>/login` and `<HIRELOOP_SUPABASE_URL>/auth/v1/health`
   from the internet. It fails if one does not answer within 5 minutes.

Only ports 80 and 443 are open to the internet, and only `edge` listens on
them. SSH is open to IAP only. Postgres, Mailpit, the API port and the web
port stay on 127.0.0.1.

The workflow is skipped until `GCP_WORKLOAD_IDENTITY_PROVIDER` is set.
Nothing here runs `terraform apply`. You apply Terraform by hand on your own
machine.

Forks can't deploy, by design: the Deploy (Google Cloud) workflow runs
only in `RLinV1/HireLoop`, and the VM fetches the commit from that
repository. That keeps a fork's copy of the workflow, and any pull request,
away from the deploy service account and the VM.

## What to set in GitHub

Open the repository's **Settings > Secrets and variables > Actions**.
`terraform output github_settings` prints the variables.

Variables:

| Name | Value |
|---|---|
| `GCP_PROJECT_ID` | The project ID. |
| `GCP_REGION` | The region, for example `us-central1`. |
| `GCP_ZONE` | The VM's zone, for example `us-central1-a`. |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | The provider's full name, `projects/<number>/locations/global/workloadIdentityPools/hireloop-github/providers/github`. |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | The deploy service account's email. |
| `GCP_INSTANCE_NAME` | The VM's name. |
| `GCP_ARTIFACT_REGISTRY` | `<region>-docker.pkg.dev/<project>/hireloop`. |
| `HIRELOOP_SITE_URL` | `https://<domain>`, the same as `SITE_URL` in `selfhost/.env`. |
| `HIRELOOP_API_URL` | `https://api.<domain>`, the same as `API_PUBLIC_URL`. |
| `HIRELOOP_SUPABASE_URL` | `https://supabase.<domain>`, the same as `SUPABASE_PUBLIC_URL`. |

Secret:

| Name | Value |
|---|---|
| `HIRELOOP_ANON_KEY` | `ANON_KEY` from your `selfhost/.env`. |

The web image is built with the anon key and `HIRELOOP_SITE_URL` baked in.
They must match the `.env` in Secret Manager. If you change either one, run
the workflow again so the web image is rebuilt.
The optional variable `TURNSTILE_SITE_KEY` turns the bot check on, with
`TURNSTILE_SECRET_KEY` in the `.env` ("Who can sign up" in `../README.md`).
The Brandfetch client ID, the extension's install link and the desktop download
link are built in empty, so those stay off on this host whatever `.env` says.

Environment: create an environment named `production` (**Settings >
Environments**). The deploy service account trusts only jobs that run in it.
Limit its deployment branches to `main`. You can also add yourself as a
required reviewer if you want to approve each deploy.

## Deploy by hand

1. Open the **Actions** tab and pick **Deploy (Google Cloud)**.
2. Press **Run workflow**. Run it from `main`.
3. Leave `ref` as `main` to deploy the newest commit, or enter a commit SHA,
   tag or branch.

## Roll back

Run the workflow by hand with `ref` set to an older commit SHA. If that
commit's images are still in Artifact Registry, it reuses them. Otherwise it
builds them again. The repository keeps the 20 newest versions of each image.

The rollback runs that commit's `selfhost/docker-compose.yml`. Migrations only
go forward. A rollback past a migration leaves the newer tables in the
database. The older code usually ignores them. Check `backend/alembic/` first
if the rollback crosses a migration.

Only commits that contain `infra/gcp/host/deploy.sh` can be deployed.

## Logs

- With monitoring on, the dashboard and Logs Explorer hold the logs
  (`../README.md`, "Monitoring").
- The workflow run in the Actions tab shows the script's output on the VM
  and a summary.
- On the VM, every deploy appends to `/var/log/hireloop-deploy.log`.
- The containers' own logs: open a shell with
  `gcloud compute ssh <instance> --zone <zone> --tunnel-through-iap`, then run
  `sudo docker ps` to see the containers and
  `sudo docker logs --tail 100 <container>` for one of them.

  To run Compose by hand, run
  `sudo bash infra/gcp/host/deploy.sh <sha> <registry> <project>` again from
  `/opt/hireloop/src`, or export `HIRELOOP_VERSION`, `HIRELOOP_API_IMAGE`,
  `HIRELOOP_WEB_IMAGE` and the three `HIRELOOP_*_HOST` values first, as
  `deploy.sh` does.

To read Mailpit, forward its port over IAP SSH:

```sh
gcloud compute ssh <instance> --zone <zone> --tunnel-through-iap -- -N -L 8025:127.0.0.1:8025
```

Then open `http://localhost:8025`.

## HTTPS

`edge` gets Let's Encrypt certificates for the three hostnames by itself. Each
hostname needs a DNS record that points at the VM's static IP before the
first deploy. Certificates are kept in the `caddy_data` volume. Don't delete
it: Let's Encrypt limits how often it issues certificates for the same names.
