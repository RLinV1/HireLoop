# Workday search tests ignore machine speed

- Two tests in `workday.test.js` needed a search to end within 2.5 seconds of real time. A slow runner failed one on pull request 561.
- They now count the time the extension asked to wait (`W.waited`), through the `wait` that `fillWorkday` already takes.
- With the early stop removed, both fail. On a machine slowed on purpose, an old one failed and both new ones pass.

**Left:** nothing.
