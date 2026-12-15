# OpenSpec

Every change to HireLoop is written down here before and after it ships.

- `specs/<capability>/spec.md`: how HireLoop behaves today, one folder per
  user-facing feature (`job-sources`, `extension-autofill`, `releases`).
- `changes/<name>/`: one change in flight: `proposal.md` (why and what),
  `specs/` (the requirements it adds, changes or removes), `design.md`
  (how, when it is not obvious) and `tasks.md`.
- `changes/archive/`: finished changes, dated. Archiving merges a change's spec
  updates into `specs/`.

## Commands

Install the CLI once (Node 20.19 or newer), and turn off its anonymous usage
stats:

```bash
npm install -g @fission-ai/openspec@2.3.0
openspec config set telemetry.enabled false
```

Or set `OPENSPEC_TELEMETRY=0` in your shell.

```bash
openspec new change fix-workday-date-fields   # start a change
openspec instructions proposal --change fix-workday-date-fields  # what to write
openspec status --change fix-workday-date-fields
openspec validate --all --strict              # what CI runs
openspec archive fix-workday-date-fields --yes  # last commit of the PR
openspec list            # changes in flight
openspec list --specs    # capabilities
```

Coding agents use the skills in `.claude/skills/openspec*`
(`openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, and
others).

The rule for when and how is in the root `CLAUDE.md` ("OpenSpec").
