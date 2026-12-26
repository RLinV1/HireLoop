## Why

The live site has no Local AI (`HIRELOOP_HOSTED=true`), yet its host files still download Ollama's image, several GB, and run it idle on a 4 GB machine.

## What Changes

- The AWS and Google Cloud Compose overlays put `ollama` behind the `local-ai` profile, so a deploy neither pulls nor starts it.

## Impact

`infra/*/host/docker-compose.*.yml` and the two READMEs. The self-hosted stack still starts Ollama.
