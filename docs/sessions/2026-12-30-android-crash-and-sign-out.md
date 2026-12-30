# Android: renderer crashes, sign-out and late answers

- The website tabs now handle `onRenderProcessGone`: the dead WebView is destroyed and a new one (a new `key` on the `AndroidView`) opens the tab's page again. Before, a crashed or reclaimed renderer closed the app.
- `AppViewModel.leave()` clears the encrypted session itself, since the retired client's store no longer writes. A 401 from `/auth/me` after a refresh that worked used to leave the tokens for the next launch.
- `loadFilterOptions` and `findWebAddress` drop an answer from a client that is no longer current, as iOS does.
- Undo floors the queued count at zero (an Undo kept from before a kill was never counted).
- Saving a website file catches `Throwable` on its plain thread; the in-memory cap is now 10 MB.

**Left:** the view model has no JVM tests (it is Android-only), so the sign-out and late-answer checks rely on review and the emulator suite.
