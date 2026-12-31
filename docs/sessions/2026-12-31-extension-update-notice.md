# The extension says when an update is out (2026-12-31)

- The side panel asks the website's new `GET /api/extension-version` each time it opens. When a newer release is out, a line under the top bar names both versions, and **Get the Update** opens Set Up the Extension.
- The website reuses `latestExtension()`, so GitHub is still asked by the web server only, at most every 12 hours, and `UPDATE_CHECK=off` still turns that off.
- It is a line in the panel, not a Chrome notification: that needs one more permission, which Chrome asks people to accept.
- It compares released versions. Merged changes that are not released yet show nothing.

Left: not tried in a real Chrome. The notice works only once the website with the new route is live.
