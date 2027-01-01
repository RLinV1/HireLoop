## Why

Sign out on Android (`AppViewModel.leave()`) and iPhone (`AppModel`) revoked only the app's own token, then deleted the web view's cookies (#694). The website tabs' own Supabase session, from the hand-over or a password sign-in in a tab, was never revoked, so a copy of those cookies stayed valid until it expired. On Android, `WebScreen.download()` also copies the site's cookies into DownloadManager, whose queue outlives Sign out. The desktop app already calls the website's `POST /api/sign-out` before it clears its cookies.

## What Changes

- At Sign out (and whenever the app leaves the account), both phone apps read the website tabs' cookies before clearing them and send them to the website's `POST /api/sign-out` in the background, with a 5 second limit and no redirect. A website that is off, slow or without the route changes nothing: Sign out finishes at once, as before.
- Android removes the app's downloads still waiting in DownloadManager at Sign out; finished files stay.
- New `WebSignOut` in Android `core` and iOS `HireLoopCore`, with tests.

## Impact

Android `core` and `app`, iOS `HireLoopCore` and `AppModel`. No server change: the website's route exists (`frontend/src/app/api/sign-out/route.ts`) and allows a request with no `Sec-Fetch-Site`. No migration.
