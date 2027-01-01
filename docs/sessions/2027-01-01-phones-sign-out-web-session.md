# 2027-01-01: Phone Sign out ends the website tabs' session too (#694)

- **Found in the 2026-12-31 audit:** Android and iPhone Sign out revoked the app's token and deleted the web view's cookies, but never the website tabs' own Supabase session. On Android, `WebScreen.download()` puts the site's cookies into DownloadManager requests, whose queue outlives Sign out. Desktop already calls `POST /api/sign-out` first.
- **Built:** `WebSignOut` in Android `core` (OkHttp, no redirect, no cookie jar, 5 second call limit) and iOS `HireLoopCore` (the RFC 6265 cookie match, `URLSessionTransport`, 5 second request limit). Android `leave()` reads `CookieManager.getCookie(web)` before it clears the cookies and sends it on an IO scope that outlives the view model; it also removes the app's pending, running and paused downloads (DownloadManager lists only the app's own). iOS `leave()` reads the data store's cookies, then clears the store, then sends.

**Decided:** the request goes from the app's own code with the tabs' cookies, not from a script in a tab, as desktop sends it from its main process: it works when no tab was opened since launch (the cookies outlive a relaunch), and a page's own script can't get in the way. Sign out never waits for it, so a website that is off can't hold it. It runs on every `leave()` (Sign out, a session the server ended, a 401), since each clears the same cookies.

**Not checked here:** Gradle and Swift can't build in this sandbox; Android and iOS CI run the tests. Not tried on a real phone against a real website.
