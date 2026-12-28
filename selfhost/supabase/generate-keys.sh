#!/bin/sh
# Writes the self-hosted Supabase secrets into selfhost/.env (git-ignored by
# the root .gitignore's `.env*`). Safe to re-run: a value already in .env is
# kept, so the database password and signing key never change under a
# running install by accident.
#
#   sh selfhost/supabase/generate-keys.sh               fill in what's missing
#   sh selfhost/supabase/generate-keys.sh --rotate-jwt  new signing key, anon
#                                                       and service keys (signs
#                                                       everyone out; restart
#                                                       auth, storage, api, web)
#   ENV_FILE=/path/.env sh .../generate-keys.sh         write somewhere else
#
# Needs node >= 18, or docker (runs node:22-alpine). Nothing leaves the machine.
set -eu

here=$(cd "$(dirname "$0")" && pwd)
selfhost=$(dirname "$here")
env_file=${ENV_FILE:-$selfhost/.env}
rotate_jwt=false
[ "${1:-}" = "--rotate-jwt" ] && rotate_jwt=true

if command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]; then
    generated=$(node "$here/generate-keys.mjs")
else
    generated=$(docker run --rm --network none -v "$here/generate-keys.mjs:/g.mjs:ro" node:22-alpine node /g.mjs)
fi

if [ ! -f "$env_file" ]; then
    cp "$selfhost/.env.example" "$env_file"
    echo "Created $env_file from .env.example"
fi
chmod 600 "$env_file"

value_of() { echo "$generated" | grep "^$1=" | cut -d= -f2-; }
current() { grep "^$1=" "$env_file" | tail -n 1 | cut -d= -f2- | sed "s/^'//; s/'\$//"; }

set_var() {
    name=$1 val=$2
    case "$val" in '{'*|'['*) val="'$val'" ;; esac   # JSON: single-quote so compose reads it literally
    tmp=$(mktemp)
    if grep -q "^$name=" "$env_file"; then
        # awk, not sed: the values hold / + = characters
        awk -v n="$name" -v v="$val" 'BEGIN{FS=OFS="="} $1==n {print n "=" v; next} {print}' "$env_file" > "$tmp"
    else
        cp "$env_file" "$tmp"; echo "$name=$val" >> "$tmp"
    fi
    cat "$tmp" > "$env_file"; rm -f "$tmp"
    echo "  set $name"
}

# SITE_ACCOUNTS_KEY seals saved job-site passwords: never replaced, even by
# --rotate-jwt, since a new key can't open what the old one sealed.
for name in POSTGRES_PASSWORD JWT_SECRET GMAIL_ENCRYPTION_KEY SITE_ACCOUNTS_KEY GRAFANA_PASSWORD; do
    [ -n "$(current $name)" ] || set_var "$name" "$(value_of $name)"
done

# The signing key and the keys signed with it only make sense together.
jwt_group="JWT_KEYS JWT_JWKS ANON_KEY SERVICE_ROLE_KEY"
missing=false
for name in $jwt_group; do [ -n "$(current $name)" ] || missing=true; done
if $missing || $rotate_jwt; then
    for name in $jwt_group; do set_var "$name" "$(value_of $name)"; done
fi

echo "Done: $env_file"
