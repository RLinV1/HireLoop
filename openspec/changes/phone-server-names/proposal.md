## Why

The phone apps refused some home server names that the website tabs, the desktop app and browsers take (#697). Android and iPhone counted any host starting with `fc` or `fd` as an IPv6 private range, so `http://fdnas:8000` was refused with "Use https". On Android, `java.net.URI` gives no host for a name with `_`, so `http://my_server:8000` was refused too, while iPhone and desktop accept it. Android's website tabs also kept the old site's pages in their Back history after the address changed.

## What Changes

- The IPv6 ranges (`::1`, `fe80:`, `fc`, `fd`) count only for an IPv6 literal, a host with a `:`, on Android and iPhone.
- Android's `ServerAddress`, `WebAddress` and `WebSignIn` parse with OkHttp's `HttpUrl` (already the app's HTTP library), which accepts `_` in a name as browsers do. The web view's file-saving origin rule comes from `WebAddress.origin`.
- `shared/parity-cases.json` gets `server_addresses`, run by Android's `ParityTest`, iPhone's `ParityTests` and the desktop app's address test.
- After the website address changes, Android's website tab clears the view's Back history once the new site's first page loads.

## Impact

Android `core` and `app`, iOS `HireLoopCore`, desktop tests and the desktop workflow's paths. No server or database change. An address typed with its default port (`http://nas:80`) is now saved on Android without it, as on desktop.
