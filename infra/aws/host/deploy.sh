#!/usr/bin/env bash
# Deploys one commit of HireLoop on the AWS host (infra/aws/host/README.md).
# The Deploy workflow runs it as root through SSM Run Command, from a checkout
# of that commit at /opt/hireloop/src. It is safe to run again by hand:
#
#   sudo bash infra/aws/host/deploy.sh <sha> <ecr_api_url> <ecr_web_url> <region>
#
# It writes selfhost/.env from the SSM parameter /hireloop/selfhost-env
# (override with HIRELOOP_SSM_ENV_PARAM), pulls the commit's images from ECR
# and brings the stack up with infra/aws/host/docker-compose.aws.yml on top.
# It never prints the .env file. The log also goes to
# /var/log/hireloop-deploy.log.
set -euo pipefail

# SSM runs commands with a bare environment: no HOME (docker login keeps its
# credentials under it) and a short PATH.
export HOME="${HOME:-/root}"
export PATH="/usr/local/bin:/usr/local/sbin:/usr/bin:/usr/sbin:/bin:/sbin:${PATH:-}"

LOG_FILE=/var/log/hireloop-deploy.log
exec > >(tee -a "$LOG_FILE") 2>&1

log() { printf '%s  %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }

if [ "$#" -ne 4 ]; then
  echo "usage: $0 <commit-sha> <ecr-api-repository-url> <ecr-web-repository-url> <aws-region>" >&2
  exit 2
fi
SHA=$1
ECR_API=$2
ECR_WEB=$3
REGION=$4

ECR_PATTERN='^[0-9]{12}\.dkr\.ecr\.[a-z0-9-]+\.amazonaws\.com(\.cn)?/[a-z0-9][a-z0-9._/-]*$'
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "commit must be a full 40-character SHA, got '$SHA'"
[[ "$ECR_API" =~ $ECR_PATTERN ]] || die "not an ECR repository URL: '$ECR_API'"
[[ "$ECR_WEB" =~ $ECR_PATTERN ]] || die "not an ECR repository URL: '$ECR_WEB'"
[[ "$REGION" =~ ^[a-z]{2}(-[a-z]+)+-[0-9]$ ]] || die "not an AWS region: '$REGION'"

# The repo root: this file is infra/aws/host/deploy.sh.
SRC=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
cd "$SRC"
ENV_FILE=selfhost/.env
SSM_PARAM=${HIRELOOP_SSM_ENV_PARAM:-/hireloop/selfhost-env}
WAIT_TIMEOUT=${HIRELOOP_WAIT_TIMEOUT:-600}

# One deploy at a time on this host.
exec 9>/run/hireloop-deploy.lock
flock -w 900 9 || die "another deploy still holds /run/hireloop-deploy.lock"

log "Deploying $SHA from $SRC"
if [ -d .git ]; then
  head_sha=$(git rev-parse HEAD 2>/dev/null || true)
  [ "$head_sha" = "$SHA" ] || log "warning: the checkout is at ${head_sha:-unknown}, not $SHA"
fi

# 1. selfhost/.env from SSM, readable by root only. Written to a temporary
#    file first, so a failed read leaves the last good .env in place.
log "Reading $SSM_PARAM from SSM"
umask 077
env_tmp=$(mktemp "$ENV_FILE.XXXXXX")
trap 'rm -f "$env_tmp"' EXIT
aws ssm get-parameter --region "$REGION" --name "$SSM_PARAM" --with-decryption \
  --query Parameter.Value --output text > "$env_tmp"
[ -s "$env_tmp" ] || die "$SSM_PARAM is empty"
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
  [ -n "$url" ] || die "$name is not set in $SSM_PARAM"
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
export HIRELOOP_ECR_API=$ECR_API
export HIRELOOP_ECR_WEB=$ECR_WEB
export HIRELOOP_SITE_HOST HIRELOOP_API_HOST HIRELOOP_SUPABASE_HOST
HIRELOOP_EDGE_CONFIG=$(sha256sum infra/aws/host/Caddyfile | cut -d " " -f 1)
export HIRELOOP_EDGE_CONFIG

# 2. ECR login. Both repositories are in one registry.
registry=${ECR_API%%/*}
[ "$registry" = "${ECR_WEB%%/*}" ] || die "the api and web repositories are in different registries"
log "Logging in to $registry"
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "$registry" >/dev/null

compose=(docker compose -f selfhost/docker-compose.yml -f infra/aws/host/docker-compose.aws.yml)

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

log "Deployed $SHA"
