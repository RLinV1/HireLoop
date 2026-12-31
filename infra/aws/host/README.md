# Deploying to your own AWS instance

These files run HireLoop on one EC2 instance in your own AWS account. The
Terraform in `infra/aws/` creates the instance, the ECR repositories and the
IAM roles. The files here are what runs on the instance:

- `deploy.sh` brings one commit of the stack up on the instance.
- `docker-compose.aws.yml` is a Compose override. It runs the images from ECR
  and adds `edge`, a Caddy server that serves HTTPS for the three public
  hostnames.
- `Caddyfile` is the config of `edge`. It holds a request for up to 75 seconds
  while a deploy restarts the website or the API, so keep `deploy.sh` replacing
  the API before the rest: both down together lasts longer than that.
  On the Supabase hostname it passes
  Storage and only the Auth paths a browser opens itself; the rest of
  `/auth/v1` answers 404 (`docs/auth.md`, "The public edge").

## How a deploy works

1. A pull request merges to `main`.
2. The **CI** workflow runs on `main`.
3. When CI succeeds, the **Deploy** workflow starts. It skips
   this commit when a newer one has passed CI or is still in it, so many
   merges close together make few deploys (`docs/ci.md`, "Skipped deploys").
4. Deploy builds the `api` and `web` images and pushes them to ECR. Each image
   gets two tags: the commit SHA and `latest`. If both SHA tags already exist,
   it skips the build.
5. Deploy asks SSM Run Command to run a script on the instance. The script
   checks out that exact commit in `/opt/hireloop/src` and runs
   `infra/aws/host/deploy.sh`.
6. `deploy.sh` writes `selfhost/.env` from the SSM parameter
   `/hireloop/selfhost-env`. It logs in to ECR, pulls the images and runs
   `docker compose up -d --wait`. The `migrate` service applies new
   migrations before the API starts.
7. Deploy checks `<HIRELOOP_API_URL>/health`, `<HIRELOOP_SITE_URL>/login` and
   `<HIRELOOP_SUPABASE_URL>/auth/v1/health` from the internet. It fails if one
   does not answer within 5 minutes.

The instance needs no SSH. Only ports 80 and 443 are open, and only `edge`
listens on them. Postgres, Mailpit, the API port and the web port stay on
127.0.0.1.

Deploy does nothing until `AWS_DEPLOY_ROLE_ARN` is set. Nothing here runs
`terraform apply`. You apply Terraform by hand on your own machine.

Forks can't deploy, by design: the Deploy workflow runs only in
`RLinV1/HireLoop`, and the instance fetches the commit from that repository.
That keeps a fork's copy of the workflow, and any pull request, away from
the deploy role and the host.

## What to set in GitHub

Open the repository's **Settings > Secrets and variables > Actions**.
`terraform output` prints most of these values.

Variables:

| Name | Value |
|---|---|
| `AWS_REGION` | The region, for example `us-east-1`. |
| `AWS_DEPLOY_ROLE_ARN` | The deploy role's ARN. |
| `AWS_PLAN_ROLE_ARN` | The read-only plan role's ARN. It works only in the `plan` environment. |
| `HIRELOOP_INSTANCE_ID` | The instance ID, `i-...`. |
| `HIRELOOP_ECR_API` | The full URL of the api ECR repository. |
| `HIRELOOP_ECR_WEB` | The full URL of the web ECR repository. |
| `HIRELOOP_SITE_URL` | `https://<domain>`, the same as `SITE_URL` in `selfhost/.env`. |
| `HIRELOOP_API_URL` | `https://api.<domain>`, the same as `API_PUBLIC_URL`. |
| `HIRELOOP_SUPABASE_URL` | `https://supabase.<domain>`, the same as `SUPABASE_PUBLIC_URL`. |
| `TF_STATE_BUCKET` | The state bucket that `infra/aws/bootstrap` made. |
| `HIRELOOP_TFVARS` | The contents of your `terraform.tfvars`, for the Infra plan workflow. Put no secrets in it. |

Secret:

| Name | Value |
|---|---|
| `HIRELOOP_ANON_KEY` | `ANON_KEY` from your `selfhost/.env`. |

The web image is built with the anon key and `HIRELOOP_SITE_URL` baked in. They
must match the `.env` in SSM. If you change either one, run Deploy again so the
web image is rebuilt.
The optional variable `TURNSTILE_SITE_KEY` turns the bot check on, with
`TURNSTILE_SECRET_KEY` in the `.env` ("Who can sign up" in `../README.md`).
The Brandfetch client ID, the extension's install link and the desktop download
link are built in empty, so those stay off on this host whatever `.env` says.

Environment: create an environment named `production` (**Settings >
Environments**). The deploy role trusts only jobs that run in it. Limit its
deployment branches to `main`. You can also add yourself as a required
reviewer if you want to approve each deploy.

Create a second environment named `plan`. The plan role trusts only jobs that
run in it. Add yourself as a required reviewer: a pull request can change the
workflow file, so this approval is what stops an unreviewed branch from using
the role. Each Infra plan run then waits for you to approve it.

The SSM parameter: put your whole `selfhost/.env` in the SecureString
parameter `/hireloop/selfhost-env`. Make it with
`./selfhost/supabase/generate-keys.sh` on your machine, then set the three
public URLs in it. For example:

```sh
aws ssm put-parameter --name /hireloop/selfhost-env --type SecureString \
  --tier Intelligent-Tiering \
  --value file://selfhost/.env --overwrite
```

Keep a copy of that `.env` somewhere safe. It holds `SITE_ACCOUNTS_KEY`, and
the database backups need it.

## Deploy by hand

1. Open the **Actions** tab and pick **Deploy**.
2. Press **Run workflow**. Run it from `main`.
3. Leave `ref` as `main` to deploy the newest commit, or enter a commit SHA,
   tag or branch.

## Roll back

Run **Deploy** by hand with `ref` set to an older commit SHA. If that commit's
images are still in ECR, Deploy reuses them. Otherwise it builds them again.

The rollback runs that commit's `selfhost/docker-compose.yml`. Migrations only
go forward. A rollback past a migration leaves the newer tables in the
database. The older code usually ignores them. Check `backend/alembic/` first
if the rollback crosses a migration.

Only commits that contain `infra/aws/host/deploy.sh` can be deployed.

## Logs

- The Deploy run in the Actions tab shows the script's output on the instance
  and a summary.
- On the instance, every deploy appends to `/var/log/hireloop-deploy.log`.
- SSM keeps each command's output. Find it in the AWS console under
  **Systems Manager > Run Command > Command history**.
- The containers' own logs: open a shell with
  `aws ssm start-session --target <instance-id>`, then run:

  ```sh
  cd /opt/hireloop/src
  sudo docker compose -f selfhost/docker-compose.yml \
    -f infra/aws/host/docker-compose.aws.yml logs --tail 100 api
  ```

  `deploy.sh` exports the variables the override needs. To run Compose by hand,
  run `sudo bash infra/aws/host/deploy.sh <sha> <ecr-api> <ecr-web> <region>`
  again, or export `HIRELOOP_VERSION`, `HIRELOOP_ECR_API`, `HIRELOOP_ECR_WEB`
  and the three `HIRELOOP_*_HOST` values first.

To read Mailpit, forward its port over SSM:

```sh
aws ssm start-session --target <instance-id> \
  --document-name AWS-StartPortForwardingSession \
  --parameters portNumber=8025,localPortNumber=8025
```

Then open `http://localhost:8025`.

## HTTPS

`edge` gets Let's Encrypt certificates for the three hostnames by itself. Each
hostname needs a DNS record that points at the instance before the first
deploy. Certificates are kept in the `caddy_data` volume. Don't delete it:
Let's Encrypt limits how often it issues certificates for the same names.

## Infra plan

The **Infra plan** workflow runs on every pull request that changes
`infra/aws/`. It runs `terraform plan` with the plan role and posts the plan
as a comment on the pull request. Each new push updates the same comment.

- It needs `AWS_PLAN_ROLE_ARN`, `AWS_REGION`, `TF_STATE_BUCKET` and
  `HIRELOOP_TFVARS`.
- `HIRELOOP_TFVARS` is written to a file for each run and passed with
  `-var-file`. Variables are not masked in logs, so keep secrets out of it.
- It runs in the `plan` environment and waits for its required reviewer.
- It never applies. It also skips pull requests from forks.
- The plan role reads only what this configuration manages. If you add a
  resource type and the plan fails with `AccessDenied`, add the read action
  to `github_plan` in `infra/aws/github_oidc.tf`.
- The plan shows resource names, ARNs and your account ID. On a public
  repository anyone can read the comment and the log.
