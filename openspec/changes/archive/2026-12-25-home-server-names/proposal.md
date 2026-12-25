## Why

The apps refused plain http to a single-word name such as `http://nas:3000` or `http://hireloop:3000`, though such a name is a home server or a Docker host, not a public address (#357).

## What Changes

- The desktop, Android and iPhone apps and the extension all accept a single-word name as a private network, by the same rule. A bare number or a hexadecimal one stays refused.

## Impact

- `desktop/`, `android/`, `ios/` and `extension/`.
