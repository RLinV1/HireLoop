## Why

View Resume on the website shows the PDF in an `<iframe>` from a `blob:` address. Android's web view can't draw a PDF, so the Documents tab showed a blank frame (#696). The iPhone and desktop apps show the PDF.

## What Changes

- When a frame on the website shows a `blob:` file of the website's own origin, or the view hands one to its downloads, the app reads it from the page, saves it to Downloads and opens it in the phone's PDF app. Showing the same file again opens the saved copy.
- The page's answer comes through the existing file listener (website origin, main frame, size cap) and must carry the random token of the app's one ask, within a minute; any other is dropped.

## Impact

`android/app` (`ui/WebScreen.kt`). One emulator test in `WebTabTest`. No API or website change.
