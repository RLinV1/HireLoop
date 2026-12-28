# Deploys clear old images before they download new ones

## Why

The deploy on 2026-12-28 failed with "no space left on device". The server kept every version's images for 7 days and cleared them only after a deploy that worked. About 45 deploys in two days filled its 40 GB disk.

## What Changes

- Both deploy scripts remove images no container uses before the pull. The running version stays.
- A merge revision joins the two migrations #502 and #503 each put on top of `f1c6a9e3d852`; with two heads the deploy's migrate step refuses to run.
- An older version is pulled again from the registry when a rollback needs it.

## Impact

`infra/gcp/host/deploy.sh` and `infra/aws/host/deploy.sh`. No user-visible behavior changes.
