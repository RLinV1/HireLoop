#!/usr/bin/env bash
# Deploys one commit of HireLoop on the Google Cloud VM
# (infra/gcp/host/README.md). The Deploy (Google Cloud) workflow runs it as
# root over IAP SSH, from a checkout of that commit at /opt/hireloop/src. It
# is safe to run again by hand:
#
#   sudo bash infra/gcp/host/deploy.sh <sha> <registry> <project>
#
# <registry> is the Artifact Registry repository, such as
# us-central1-docker.pkg.dev/my-project/hireloop; the images are
# <registry>/api and <registry>/web.
#
# It writes selfhost/.env from the latest version of the Secret Manager
# secret <repository>-selfhost-env (override with HIRELOOP_SECRET_NAME),
# read as the VM's own service account. It pulls the commit's images and
# brings the stack up with infra/gcp/host/docker-compose.gcp.yml on top. It
# never prints the .env file or an access token. The log also goes to
# /var/log/hireloop-deploy.log.
set -euo pipefail

# A non-interactive shell may have no HOME (docker login keeps its
# credentials under it) and a short PATH.
export HOME="${HOME:-/root}"
export PATH="/usr/local/bin:/usr/local/sbin:/usr/bin:/usr/sbin:/bin:/sbin:/snap/bin:${PATH:-}"

LOG_FILE=/var/log/hireloop-deploy.log
exec > >(tee -a "$LOG_FILE") 2>&1

log() { printf '%s  %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }

if [ "$#" -ne 3 ]; then
  echo "usage: $0 <commit-sha> <artifact-registry-repository> <project-id>" >&2
  exit 2
fi
SHA=$1
REGISTRY=$2
PROJECT=$3

REGISTRY_PATTERN='^([a-z0-9-]+)-docker\.pkg\.dev/([a-z][a-z0-9-]{4,28}[a-z0-9])/([a-z0-9][a-z0-9._-]*)$'
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "commit must be a full 40-character SHA, got '$SHA'"
[[ "$PROJECT" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || die "not a project ID: '$PROJECT'"
[[ "$REGISTRY" =~ $REGISTRY_PATTERN ]] || die "not an Artifact Registry Docker repository: '$REGISTRY'"
[ "${BASH_REMATCH[2]}" = "$PROJECT" ] || die "the registry '$REGISTRY' is not in project '$PROJECT'"
REGISTRY_HOST=${REGISTRY%%/*}
REPOSITORY=${BASH_REMATCH[3]}

SECRET=${HIRELOOP_SECRET_NAME:-$REPOSITORY-selfhost-env}
[[ "$SECRET" =~ ^[A-Za-z0-9_-]{1,255}$ ]] || die "not a secret name: '$SECRET'"

# The repo root: this file is infra/gcp/host/deploy.sh.
SRC=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
cd "$SRC"
ENV_FILE=selfhost/.env
WAIT_TIMEOUT=${HIRELOOP_WAIT_TIMEOUT:-600}
METADATA=http://metadata.google.internal/computeMetadata/v1

# One deploy at a time on this VM.
exec 9>/run/hireloop-deploy.lock
flock -w 900 9 || die "another deploy still holds /run/hireloop-deploy.lock"

log "Deploying $SHA from $SRC"
if [ -d .git ]; then
  head_sha=$(git rev-parse HEAD 2>/dev/null || true)
  [ "$head_sha" = "$SHA" ] || log "warning: the checkout is at ${head_sha:-unknown}, not $SHA"
fi

# An access token of the VM's service account, from the metadata server.
# Printed only into a pipe, never to the log.
access_token() {
  curl -fsS --retry 3 -H 'Metadata-Flavor: Google' \
    "$METADATA/instance/service-accounts/default/token" \
    | sed -n 's/.*"access_token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
}

# The latest version of the secret, on stdout. With gcloud when the image
# has it, otherwise straight from the Secret Manager API.
read_secret() {
  if command -v gcloud >/dev/null 2>&1; then
    gcloud secrets versions access latest --secret="$SECRET" --project="$PROJECT" --quiet
    return
  fi
  local token
  token=$(access_token)
  [ -n "$token" ] || die "could not get an access token from the metadata server"
  # The token goes in through curl's config on stdin, so it is never in the
  # process list. The payload is base64 in the JSON answer.
  printf 'header = "Authorization: Bearer %s"\n' "$token" \
    | curl -fsS --retry 3 -K - \
      "https://secretmanager.googleapis.com/v1/projects/$PROJECT/secrets/$SECRET/versions/latest:access" \
    | tr -d '\n' \
    | sed -n 's/.*"data"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
    | base64 -d
}

# 1. selfhost/.env from Secret Manager, readable by root only. Written to a
#    temporary file first, so a failed read leaves the last good .env in place.
log "Reading the secret $SECRET in $PROJECT"
umask 077
env_tmp=$(mktemp "$ENV_FILE.XXXXXX")
trap 'rm -f "$env_tmp"' EXIT
read_secret > "$env_tmp" || die "could not read the latest version of $SECRET (has a version been added? README.md, step 5)"
[ -s "$env_tmp" ] || die "the latest version of $SECRET is empty"
mv -f "$env_tmp" "$ENV_FILE"
chmod 600 "$ENV_FILE"
umask 022

# The last value of KEY in .env, without its quotes. Read, never sourced, so
# nothing in it runs and nothing is printed.
env_value() {
  local line
  line=$(grep -E "^[[:space:]]*(export[[:space:]]+)?$1=" "$ENV_FILE" | tail -n 1 | tr -d '\r') || true
  line=${line#*=}
  line=${line#\"}; line=${line%\"}
  line=${line#\'}; line=${line%\'}
  printf '%s' "$line"
}

# The hostname of an https URL: no scheme, path or port.
host_of() {
  local name=$1 url=$2 host
  [ -n "$url" ] || die "$name is not set in the secret $SECRET"
  case "$url" in
    https://*) ;;
    *) die "$name must be an https:// URL for the public host, got '$url'" ;;
  esac
  host=${url#https://}
  host=${host%%/*}
  host=${host%%:*}
  [[ "$host" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] || die "$name has no valid hostname: '$url'"
  printf '%s' "$host"
}

HIRELOOP_SITE_HOST=$(host_of SITE_URL "$(env_value SITE_URL)")
HIRELOOP_API_HOST=$(host_of API_PUBLIC_URL "$(env_value API_PUBLIC_URL)")
HIRELOOP_SUPABASE_HOST=$(host_of SUPABASE_PUBLIC_URL "$(env_value SUPABASE_PUBLIC_URL)")
log "Hosts: $HIRELOOP_SITE_HOST, $HIRELOOP_API_HOST, $HIRELOOP_SUPABASE_HOST"

export HIRELOOP_VERSION=$SHA
export HIRELOOP_API_IMAGE=$REGISTRY/api
export HIRELOOP_WEB_IMAGE=$REGISTRY/web
export HIRELOOP_SITE_HOST HIRELOOP_API_HOST HIRELOOP_SUPABASE_HOST
HIRELOOP_EDGE_CONFIG=$(sha256sum infra/gcp/host/Caddyfile | cut -d " " -f 1)
export HIRELOOP_EDGE_CONFIG
export COMPOSE_PROFILES=

# 2. Artifact Registry login with the VM's service account. The token lasts
#    about an hour, long enough for the pull below.
log "Logging in to $REGISTRY_HOST"
token=$(access_token)
[ -n "$token" ] || die "could not get an access token from the metadata server"
printf '%s' "$token" \
  | docker login --username oauth2accesstoken --password-stdin "https://$REGISTRY_HOST" >/dev/null
unset token

compose=(docker compose -f selfhost/docker-compose.yml -f infra/gcp/host/docker-compose.gcp.yml)

show_failure() {
  log "Deploy failed. Containers:"
  "${compose[@]}" ps -a || true
  for service in migrate api web edge; do
    log "Last log lines of $service:"
    "${compose[@]}" logs --no-color --tail 80 "$service" || true
  done
}

# 3. Check the merged configuration (quietly: its output would hold the .env
#    values), pull, and start. `up --wait` returns once every service is
#    running or healthy and migrate has finished.
log "Checking the Compose configuration"
"${compose[@]}" config --quiet

# Before the pull, not after it: a busy day of deploys once filled the disk,
# and then no pull could finish. The running version stays, so the last one is
# here for a rollback; an older one is pulled again.
log "Removing images no container uses"
docker image prune -af || log "warning: image prune failed"

log "Pulling images"
if ! "${compose[@]}" pull --quiet; then
  show_failure
  die "docker compose pull failed"
fi

log "Starting the stack (waiting up to ${WAIT_TIMEOUT}s)"
if ! "${compose[@]}" up -d --wait --wait-timeout "$WAIT_TIMEOUT" api \
  || ! "${compose[@]}" up -d --wait --wait-timeout "$WAIT_TIMEOUT" --remove-orphans; then
  show_failure
  die "docker compose up failed"
fi

"${compose[@]}" ps

AGENT_CONFIG=/etc/google-cloud-ops-agent/config.yaml
if [ -d "${AGENT_CONFIG%/*}" ] && ! cmp -s infra/gcp/host/ops-agent.yaml "$AGENT_CONFIG"; then
  log "Updating the Ops Agent's settings"
  if ! install -m 0644 infra/gcp/host/ops-agent.yaml "$AGENT_CONFIG" \
    || ! systemctl restart google-cloud-ops-agent; then
    log "warning: the Ops Agent did not take its settings; the site is not affected"
  fi
fi

log "Deployed $SHA"
