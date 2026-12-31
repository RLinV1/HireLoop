# The web app (frontend/, Next.js) for self-hosting (selfhost/README.md).
# Build from the REPO ROOT: docker build -f selfhost/web.Dockerfile .
#
# Every setting is read from the container's environment when it starts, so one
# image fits any self-hosted site. Pages built ahead of time hold a placeholder
# for each NEXT_PUBLIC_* value; frontend/scripts/web-settings.mjs fills them
# in at start. A NEXT_PUBLIC_* build argument still works (the live site's
# deploy passes them) and is used where the environment has no value.
#
# Behind a TLS-intercepting proxy, pass its CA bundle as the optional build
# secret `extra_ca` (EXTRA_CA_FILE in selfhost/.env does it for compose).

# Node version from the repo's .nvmrc
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    npm ci --no-audit --no-fund

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app/frontend
ENV NEXT_TELEMETRY_DISABLED=1
# Supabase as the web server reaches it (the Supabase client runs
# server-side only: src/lib/supabase/server.ts, src/proxy.ts).
ARG NEXT_PUBLIC_SUPABASE_URL=http://supabase:8000
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=http://supabase-anon-key.invalid
ARG NEXT_PUBLIC_SITE_URL=http://site-url.invalid
ARG NEXT_PUBLIC_BRANDFETCH_CLIENT_ID=http://brandfetch-client-id.invalid
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=http://turnstile-site-key.invalid
ARG NEXT_PUBLIC_EXTENSION_INSTALL_URL=http://extension-install-url.invalid
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_BRANDFETCH_CLIENT_ID=$NEXT_PUBLIC_BRANDFETCH_CLIENT_ID \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_EXTENSION_INSTALL_URL=$NEXT_PUBLIC_EXTENSION_INSTALL_URL
COPY --from=deps /app/frontend/node_modules ./node_modules
COPY frontend/ ./
# next/font downloads the Google fonts the pages use, at build time only
# (Turbopack's fetch reads SSL_CERT_FILE, Node's NODE_EXTRA_CA_CERTS).
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca SSL_CERT_FILE=/run/secrets/extra_ca; fi; \
    npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:${NODE_VERSION}-alpine
WORKDIR /app/frontend
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# next.config.ts imports from src/, so the whole built folder comes along.
COPY --from=build --chown=node:node /app/frontend ./
# The repo's license, with WorkIt's copyright line: MIT asks that it go with
# every copy, and the image is one
COPY LICENSE /app/LICENSE
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/web-settings.mjs && exec node_modules/.bin/next start -p 3000 -H 0.0.0.0"]
