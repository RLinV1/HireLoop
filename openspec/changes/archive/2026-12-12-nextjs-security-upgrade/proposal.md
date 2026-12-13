## Why

`npm audit` in the new CI found critical advisories against Next.js 16.3.3,
including remote code execution in Image Optimization with SVG files and in
`next/og`, plus cache poisoning and SSRF. Raymond asked for the upgrade.

## What Changes

- `next` and `eslint-config-next` 16.3.3 to 16.5.1, the latest 16.x, which
  npm audit lists as the fix. A minor update in the same major: no code
  changes.
- `npm audit fix` updates `source-map-js` in the lockfile (high, event-loop
  denial of service).
- The frontend's production dependencies then report 0 vulnerabilities.

Pull request type: `fix(frontend)`.

## Capabilities

### New Capabilities

None (`skip_specs: true`): a dependency upgrade with no change to how
HireLoop behaves.

### Modified Capabilities

None.

## Impact

`frontend/package.json`, `frontend/package-lock.json`, `docs/sessions/`.
