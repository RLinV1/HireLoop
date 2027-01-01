# 2027-01-01: Android, View Resume opens the PDF (#696)

- View Resume (`applications/view-resume.tsx`) puts the PDF in an `<iframe src=blob:...>`. Android's WebView can't draw it. The issue said the view then calls `onDownloadStart`; on the emulator (Android 14) it doesn't: the frame just stays blank (the first test run showed no read at all).
- So `SAVE_BLOBS` (the document-start script, website origin only) now also watches the main document for an `<iframe>` whose `src` is a `blob:` of the page's own origin and posts `{frame: src}` (once for each frame and address, so pressing View again asks again). The listener hands that to `showBlob`, as `download()` now does with a `blob:` download (a real tap on an `<a download>`).
- `showBlob`: only when it starts with `blob:<website origin>/` and the view is on the website, it runs a script (`readBlob`) that fetches the blob, names it from a matching `a[download]` or the frame's `title`, and posts it through the existing `HireLoopFiles` web message listener (origin rule and main frame, 10 MB cap). The post carries a 128-bit random token; `saveFile` takes a tokened post only if it matches `WebHolder.asked`, within a minute, once (`compareAndSet`), and drops any other token. One ask at a time (5 s), so a page can't open the PDF app over and over. Posts with no token are the existing anchor-click saves, unchanged.
- A PDF is saved to Downloads (MediaStore) and opened with `ACTION_VIEW` and a read grant; without a PDF app the toast says so. `WebHolder.shown` remembers the last 10 saved blob addresses, so opening View again reopens the same copy. Android 8 and 9 save to the app's own folder and only say where (no FileProvider).
- No `addJavascriptInterface`; no new bridge.
- Test: `WebTabTest.aPdfShownInAFrameIsSavedToOpen` (a blob PDF frame lands in Downloads and is read once; a forged token and another site's blob are not).

Not run locally (no Gradle here); the Android emulator workflow runs it.
