## 1. Late frames

- [x] 1.1 Add `isFormAddress` and `watchEmbedded` to `extension/src/content/scan.js`
- [x] 1.2 Watch for 60 seconds in `extension/src/content/main.js` and ask the worker to fill the frames
- [x] 1.3 Add the `fillFrames` message and `injectLateFrames` to `extension/src/background.js`; inject only hiring-system frames that are not ready yet
- [x] 1.4 Make a hiring system's frame wait for its fields to settle
- [x] 1.5 Tests: "an embedded form that loads after the page is noticed, other frames are not" in `extension/test/panel.test.js`; "the worker fills a form frame that arrived after the page" in `extension/test/queue.test.js`
- [x] 1.6 Run `npm test` and `npm run lint` in `extension/`

## 2. Docs

- [x] 2.1 Update `extension/README.md` and add the session note in `docs/sessions/`
