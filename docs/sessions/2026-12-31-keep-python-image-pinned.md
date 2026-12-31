# 2026-12-31: Dependabot leaves the Python version alone

- **Done:** Dependabot no longer proposes a new Python version for the API image. This replaces #539 (3.12 to 3.15), whose image could not build.
- **Why:** the backend and Scout pin Python 3.12 on purpose, so the image cannot move by itself. `docs/ci.md` ("Dependabot") lists what to change together.
- **Left:** a real Python upgrade is its own change, not started.
