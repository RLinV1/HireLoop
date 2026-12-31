# 2026-12-30: the bundled Ollama is optional

What changed (issue 602): the `ollama` service moved behind a `local-ai` Compose profile.

Decisions: a profile was tried before and removed on 2026-12-12, because Settings > AI Models greyed out its choices with no reason. The page has said why since then, so the reason to always run it is gone. `up -d ollama` starts it without the profile, since Compose turns on the profile of a service named on the command line.

Left: nothing. Someone who used Local AI before must add `COMPOSE_PROFILES=local-ai` to `selfhost/.env` once. The README says so.
