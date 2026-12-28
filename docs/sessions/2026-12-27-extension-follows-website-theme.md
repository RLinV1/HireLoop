# The extension follows the website's theme

**Replaced the same day** by the panel's own Appearance setting (`2026-12-27-extension-settings-and-answers.md`).

- **Problem:** the panel read only the computer's setting, so it stayed white beside a dark HireLoop website (and dark beside a light one).
- **Fix:** `src/web/bridge.js` reads the website's pick and hands the one word to the service worker, which keeps it as `webTheme`. `src/popup/theme.js` sets `.dark` on the panel before the styles draw. No pick keeps following the computer.
- **Decision:** the website draws light with no pick, even on a dark computer; the panel keeps following the computer there, as before.
- **Checked:** unit tests, and a real Chromium switching the pick with the panel open.
- **Left:** the small notes under a job page's boxes stay light, since most job sites are light.
