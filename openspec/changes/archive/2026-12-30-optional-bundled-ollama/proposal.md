## Why

The `ollama` service always ran and pulled an image of several GB on the first start, though Local AI is off by default.

## What Changes

- The service sits behind a `local-ai` Compose profile. `COMPOSE_PROFILES=local-ai` in `selfhost/.env`, or `up -d ollama`, starts it.
- Settings > AI Models also says how to start it with the stack every time.
- The live hosts' own profile entry and CI's `--scale ollama=0` go, since the base file now does the job.

## Impact

Self-hosted stacks. A stack that uses Local AI keeps its running container on update, but needs the `.env` line before its next `down` and `up`. Data in `ollama-data` is untouched.
