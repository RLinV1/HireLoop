# The setup page has the extension's download

- Raymond asked why the extension's download page did not lead to the latest GitHub release, and why the site always said the extension was installed.
- "Add to Chrome" goes to `/extension-setup` until the Chrome Web Store listing exists. That page now has the Developer mode steps and, at the bottom, the newest release's zip.
- The "installed" message came from the address (`/home?installed=1`), not the browser. Raymond had the message taken out.
- Raymond had the Claude card and the two account buttons taken off the setup page: it is the steps, then the download.

**Left:** once the Store approves the extension, set `NEXT_PUBLIC_EXTENSION_INSTALL_URL` in `deploy-gcp.yml` to the listing; the setup page and every Add to Chrome button follow. An extension that is added but not connected still reads as not seen, because it answers the site only after Connect.
