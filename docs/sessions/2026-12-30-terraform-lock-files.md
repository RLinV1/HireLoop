# 2026-12-30: Dependabot updates and Terraform lock files

What changed: nine Dependabot pull requests merged (Caddy 2.11 in three places, Mailpit 1.35, setup-uv 10.4.2, google provider 8 in two folders, storage-api 1.112.46, Postgres 17.12). Then issue 605: the four Terraform folders got their lock files, and CI's Caddyfile check moved to Caddy 2.11.

Decisions: Postgres and Storage were tested first on a throwaway branch: the old version filled volumes, the new one started over them, then the old one again. The text sort version (ICU 153.121) is the same in both images, so no reindex is needed. `supabase_vault` can go from 0.3.1 to 0.3.2, but nothing here uses it.

Left: Dependabot's Python 3.15 update can't merge while `backend` and `scout` ask for Python below 3.13. Run `terraform plan` before the next apply on Google Cloud: provider 8 is a major version.
