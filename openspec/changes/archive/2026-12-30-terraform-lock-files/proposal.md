## Why

The four Terraform folders had no `.terraform.lock.hcl`, so CI's plan and a local apply could pick different provider builds, with no checksum check.

## What Changes

- `infra/aws`, `infra/gcp` and both `bootstrap` folders carry a lock file with checksums for Linux, macOS and Windows.
- CI checks the live hosts' Caddyfiles with Caddy 2.11, the version those hosts now run.

## Impact

Developers and CI only. `terraform init` now refuses a provider build that is not in the lock file.
