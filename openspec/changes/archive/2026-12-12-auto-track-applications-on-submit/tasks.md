## 1. Detect the submit

- [x] 1.1 `submitted.js`: confirmation words and addresses, posting link, the watcher (trusted clicks and submits only)
- [x] 1.2 Start the watcher on each fill (`main.js`); tell the service worker of the press and the confirmation
- [x] 1.3 Service worker: pending note per tab, read the tab after a full-page submit, track once, badge

## 2. Setting and fallback

- [x] 2.1 Popup checkbox "Track applications when I submit", on by default
- [x] 2.2 Panel note: the manual button is the fallback

## 3. Test and document

- [x] 3.1 Unit tests (`test/submitted.test.js`), service worker sandbox moved to `test/helpers.js`
- [x] 3.2 Browser run: same-page thank-you, full-page confirmation, turned off (`test/browser/run.mjs`)
- [x] 3.3 `extension/README.md`, `PRIVACY.md`, `store/LISTING.md`, session note
