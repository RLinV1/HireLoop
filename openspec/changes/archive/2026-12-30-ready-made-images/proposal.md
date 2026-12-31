## Why

Every self-hoster built the API and the website from source, which is slow on a small server (issue 603). The website also had its own address and keys written into the build, so no one image could serve two sites.

## What Changes

- Each release publishes the API and web images for amd64 and arm64 to GitHub's registry
- `selfhost/docker-compose.release.yml` runs them without building; `--build` stays for development
- The website reads its public settings when it starts, not when it is built

## Impact

`.github/workflows/release.yml`, `selfhost/`, and every place in `frontend/` that read a `NEXT_PUBLIC_*` value. The live site keeps its own build and build arguments.
