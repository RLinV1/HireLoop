# Desktop: sooner retries, a real sign-out, a tighter counts route

## Changed

- The tray looks again after 1, 2, then 5 minutes while it can't reach the server, and every ten minutes again once a look works (issue 302). A server that answers with an error still waits ten minutes. One timer, set again after every look (`desktop/src/core/backoff.ts`, `tray.ts`).
- File > Change Server, and connecting to another address, ask the website to end the session first: new `POST /api/sign-out` on the website, local scope (the account's browsers stay signed in), refused when a browser says another site's page sent it. Then the app clears its cookies, cache and HTTP auth cache as before. An older website without the route is cleared the same way.
- `GET /api/auto-apply-counts` answers 401 when the API refuses the token (the tray says Signed out instead of a failure), a fixed sentence on other failures instead of the API's own text, and still only the two counts, `no-store`.

## Checked in the audit, no change needed

- The address prompt: `https://` anywhere, `http://` only for this computer and private networks (refused for `http://hireloop.example.com`, tested), no user name, query or fragment, no redirects in the check.
- The website view: other sites' links, redirects and new windows open in the browser (http and https only), no `<webview>`, no new windows, no permissions but clipboard writes. A resume PDF in a frame shows in the app's PDF viewer and contacts no other host (tried by hand against a stand-in).

## Left

- Not tried on a real Mac, Windows PC or Linux desktop.
