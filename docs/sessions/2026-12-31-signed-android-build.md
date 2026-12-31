# 2026-12-31: A signed Android build

Issue 594.

- The release build is shrunk but keeps its class names. HireLoop is open source, so hiding them protects nothing, and crash reports stay readable.
- The key is Raymond's to make and store. Until then the release job only says that it is missing.
- The version code is made from the release's number, so each release installs over the last.

Left: Raymond makes the key (`docs/releases.md`, "The Android app"), then someone tries the first signed app on a phone. The issue stays open until then.
