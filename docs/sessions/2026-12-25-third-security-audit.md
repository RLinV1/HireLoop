# Third security audit

Raymond asked for an isolated security audit of all the code, then 80% test
coverage. This is the audit's half; findings are in `docs/security-audit.md`
("Third audit").

- Fixed: a crafted email or resume could stall the API for everyone.
- Fixed: four GitHub Actions were pinned to tags.
- Checked and sound: ownership on every lookup by id read, both outbound page
  readers, sign-in limits on the live edge, the extension's messages, the
  desktop and phone apps' web views, ports.

Left: test coverage, in pull requests of its own.
