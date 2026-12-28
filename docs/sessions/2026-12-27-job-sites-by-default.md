# Auto Apply works on job sites without a setting

- `https://*/*` is now a required permission, given at install. The "Work on every job site" checkbox is gone, and Settings links to Auto Apply instead.
- Existing copies register the website's bridge on update, so nothing needs a second connect.
- The privacy page and policy now also say the extension presses I Agree on a site's privacy or terms notice.

**Decided:** Raymond wants it on by default and not a setting (2026-12-27). Chrome grants an optional permission only in a click, so it had to become a required one. The limit left to the person is Chrome's own Site access.

**Left:** Chrome turns a store copy off on this update until the person accepts the new access. An unpacked copy needs a reload. The store's review may take longer: paste the new rows of `extension/store/LISTING.md`.
