# Tasks

## 1. Fix

- [x] 1.1 Reproduce: a fresh clone with keys generated fails `docker compose build migrate` with "failed to stat selfhost/no-extra-ca.pem"
- [x] 1.2 Add the `.gitignore` exception and commit the empty file
- [x] 1.3 Note the file in the compose comment and `selfhost/README.md`
- [x] 1.4 Check: a fresh clone of the branch passes `docker compose config` and gets past the secret in `docker compose build migrate`
