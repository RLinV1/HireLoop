# The API for self-hosting (selfhost/README.md), built without the private
# fill-engine submodule: with no Rules table the API still starts and
# only /extension/rules answers 503.
# Build from the REPO ROOT: docker build -f selfhost/api.Dockerfile .
#
# Behind a TLS-intercepting proxy, pass its CA bundle as the optional build
# secret `extra_ca` (EXTRA_CA_FILE in selfhost/.env does it for compose);
# each step that downloads trusts it. It is also added to the image's trust
# store, so the running api and jobs containers work behind the same proxy.
FROM python:3.12-slim

# Sourced by every RUN that downloads: trusts /run/secrets/extra_ca if given.
ENV CA_HOOK='if [ -s /run/secrets/extra_ca ]; then export SSL_CERT_FILE=/run/secrets/extra_ca PIP_CERT=/run/secrets/extra_ca; fi'

# uv from PyPI rather than ghcr.io/astral-sh/uv, since
# some networks can't reach ghcr.io's blob host.
RUN --mount=type=secret,id=extra_ca,required=false \
    eval "$CA_HOOK" && pip install --no-cache-dir uv==0.12.19

# pyproject.toml asks for a uv-managed interpreter (laptops); in the image the
# base's own 3.12 is the pinned one, so uv uses it instead of downloading one.
# Bytecode is compiled once here, not on every cold start.
ENV UV_PYTHON_PREFERENCE=only-system \
    UV_PYTHON=/usr/local/bin/python3.12 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

# Word uploads are rendered locally to PDF.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libreoffice-writer-nogui fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --uid 1000 api
WORKDIR /app/backend

# Dependencies first, so a code-only change reuses this layer
COPY scout/pyproject.toml /app/scout/
COPY scout/workit_scout /app/scout/workit_scout
# The scraper package (KAN-605), its board catalog, which
# app/scraper/schedules.py reads at /app/scraper/boards.csv, and its checked
# company websites beside it (app/scraper/worker.py, for logos)
COPY scraper/pyproject.toml scraper/boards.csv scraper/checked_websites.csv /app/scraper/
COPY scraper/workit_scraper /app/scraper/workit_scraper
COPY backend/pyproject.toml backend/uv.lock ./
RUN --mount=type=secret,id=extra_ca,required=false \
    eval "$CA_HOOK" && uv sync --frozen --no-dev --no-install-project

COPY backend/alembic.ini ./
COPY backend/alembic ./alembic
COPY backend/data ./data
COPY backend/scripts ./scripts
COPY backend/app ./app
# The repo's license, with WorkIt's copyright line: MIT asks that it go with
# every copy, and the image is one
COPY LICENSE /app/LICENSE
# Pinned Tectonic and its warm cache into vendor/tectonic/. Owned by the
# runtime user: Tectonic writes into its cache even offline, so a writable
# cache is used in place (no copy to /tmp)
# TECTONIC=skip (TECTONIC_BUILD in selfhost/.env) builds without it, for a
# network that can't reach github.com and relay.fullyjustified.net: the API
# runs, but every resume PDF answers "This Resume Isn't Loading Right Now".
ARG TECTONIC=warm
RUN --mount=type=secret,id=extra_ca,required=false \
    eval "$CA_HOOK" && mkdir -p vendor \
    && if [ "$TECTONIC" != skip ]; then .venv/bin/python scripts/fetch_tectonic.py; fi \
    && chown -R api:api vendor

# The running containers (the `jobs` service reads company job boards, the API
# calls Ollama, Gmail and others) need the same CA behind an intercepting
# proxy, or every HTTPS read fails certificate checks. Add it to the image's
# trust store; with no secret the store is unchanged.
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -s /run/secrets/extra_ca ]; then cat /run/secrets/extra_ca >> /etc/ssl/certs/ca-certificates.crt; fi
ENV SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt

# Keep connections open across requests (app/config.py, db_pool_size)
ENV DB_POOL_SIZE=5

# The proxy hops whose X-Forwarded-For uvicorn believes (comma-separated
# addresses or networks). uvicorn reads this variable itself, and the API
# reads it too (backend/app/client_address.py). It then takes the rightmost
# address no trusted hop added, so a client can't pick the address the
# per-address brakes see. Never "*": uvicorn then takes the leftmost address,
# which the client writes itself. This default trusts only the container;
# the Compose stack passes the hops in front of it (selfhost/docker-compose.yml).
ENV FORWARDED_ALLOW_IPS=127.0.0.1

USER api
EXPOSE 8080
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers", "--no-access-log"]
