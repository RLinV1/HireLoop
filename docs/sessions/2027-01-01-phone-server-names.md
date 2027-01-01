# 2027-01-01: Phones take every home server name desktop takes (#697)

- **Found in the 2026-12-31 audit:** Android and iPhone counted any host starting with `fc` or `fd` as an IPv6 private range, so `http://fdnas:8000` was refused with "Use https". Android's `java.net.URI` gives no host for a name with `_`, so `http://my_server:8000` was refused there too. Android's website tabs kept the old site's Back history after the address changed.
- **Built:** the IPv6 ranges count only for a host with a `:` (Android `ServerAddress.isPrivate`, iOS `ServerAddress.isPrivate`). Android parses with OkHttp's `HttpUrl` in `ServerAddress`, `WebAddress` (`guess`, `sameSite`, new `origin`) and `WebSignIn.isLogin`; `WebScreen`'s file-saving origin rule uses `WebAddress.origin`, since URI would have made `http://null:3000` for such a name. `WebHolder.historyOf` notes the site the view's history holds; the new site's first finished page clears it.
- **Parity:** `shared/parity-cases.json` has `server_addresses`, run by `ParityTest`, `ParityTests` and `desktop/test/server-address.test.ts` (the desktop workflow now runs when that file changes). The website has no address parser, so its parity test skips them.

**Decided:** `HttpUrl`, since OkHttp is already `core`'s HTTP library and the request itself is built from the same parser. A default port typed out (`http://nas:80`) is now dropped on Android, as desktop does; iPhone keeps it, so the shared cases avoid it, and `.lan` too (ATS).

**Not checked here:** Gradle and Swift can't build in this sandbox; Android and iOS CI run the tests. Back after an address change was not tried on a real phone.
