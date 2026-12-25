## 1. Desktop

- [x] 1.1 `core/backoff.ts`: the next look's wait (10 minutes; 1, 2, 5 after looks that couldn't reach the server), with unit tests
- [x] 1.2 The tray sets one timer after every look instead of a fixed interval; end-to-end test with recorded timers
- [x] 1.3 Change Server and a new address call `POST /api/sign-out` before clearing the cookies (and HTTP auth cache); end-to-end test

## 2. Website

- [x] 2.1 `POST /api/sign-out`: local-scope sign-out, cookies deleted, refused from another site's page; unit test for the check
- [x] 2.2 `GET /api/auto-apply-counts`: 401 when the API refuses the token, a fixed 502 sentence otherwise, only the two counts; unit tests
