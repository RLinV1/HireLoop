# The live hosts no longer start Ollama

The live site has no Local AI, but its Compose files still pulled Ollama's
image and ran it idle on a 4 GB machine. Both live overlays now put the service
behind the `local-ai` profile, so `pull` and `up` skip it. The self-hosted
stack is unchanged.
