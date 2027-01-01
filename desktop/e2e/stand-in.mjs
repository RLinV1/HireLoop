// A stand-in HireLoop website for the desktop app's end-to-end tests
// (desktop/CLAUDE.md, "Tests"). Node standard library only. It answers the
// two routes the app itself reads as the website does
// (frontend/src/app/api/session and api/auto-apply-counts), with a sign-in
// page that sets a cookie. Not a HireLoop server: nothing here is real, and
// it listens on 127.0.0.1 only. With a base path ("/hireloop") it is a site
// served under that path: every page and route is under it, and anything
// outside it answers 404.
import http from "node:http";

export function startStandIn(port = 0, base = "") {
  const state = {
    counts: { queued: 2, needs_you: 1 },
    countsDown: false,
    redirectSession: false,
    log: [],
    // Each POST /api/sign-out: whether it carried the sign-in, and its Sec-Fetch-Site.
    signOuts: [],
  };

  const server = http.createServer((req, res) => {
    const full = new URL(req.url, "http://127.0.0.1");
    const inside = !base || full.pathname === base || full.pathname.startsWith(`${base}/`);
    // The path as the website names its pages, with the site's own path taken off.
    const url = { pathname: inside ? full.pathname.slice(base.length) || "/" : null };
    const signedIn = (req.headers.cookie ?? "").includes("signed-in=1");
    state.log.push(`${req.method} ${full.pathname}`);
    const json = (status, value) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const redirect = (to, headers = {}) => {
      res.writeHead(302, { Location: to.startsWith("/") ? `${base}${to}` : to, ...headers });
      res.end();
    };

    if (url.pathname === null) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not here");
    }
    if (url.pathname === "/api/session") {
      return state.redirectSession ? redirect("http://127.0.0.1:1/elsewhere") : json(200, { signed_in: signedIn });
    }
    if (url.pathname === "/api/auto-apply-counts") {
      if (state.countsDown) return req.socket.destroy();
      return signedIn ? json(200, state.counts) : json(401, { error: "Signed out." });
    }
    if (url.pathname === "/api/sign-out" && req.method === "POST") {
      state.signOuts.push({ signedIn, site: req.headers["sec-fetch-site"] ?? null });
      res.writeHead(204);
      return res.end();
    }
    if (url.pathname === "/go-home") return redirect(signedIn ? "/home" : "/login");
    if (url.pathname === "/do-sign-in") {
      return redirect("/home", { "Set-Cookie": `signed-in=1; Path=${base || "/"}; Max-Age=86400; HttpOnly` });
    }
    if (url.pathname === "/do-sign-out") {
      return redirect("/login", { "Set-Cookie": `signed-in=; Path=${base || "/"}; Max-Age=0; HttpOnly` });
    }
    if (/^\/(home|applications)(\/|$)/.test(url.pathname) && !signedIn) return redirect("/login");
    res.writeHead(url.pathname === "/applications/gone" ? 404 : 200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><title>HireLoop website</title>
      <h1 id=page>${url.pathname.replace(/[^/a-z-]/g, "")}</h1>
      <a id=sign-in href="${base}/do-sign-in">Sign in</a>
      <a id=sign-out href="${base}/do-sign-out">Sign out</a>
      <a id=same href="${base}/jobs">Jobs</a>
      <a id=away href="https://elsewhere.example.com/post">Another site</a>
      <a id=google href="https://auth.example.com/auth/v1/authorize?provider=google">Google</a>
      <a id=mail href="mailto:jobs@example.com?subject=Hello">Email</a>
      <a id=call href="tel:+16315550100">Call</a>
      <button id=popup onclick="window.open('https://popup.example.com/')">Pop</button>`);
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        // The address to connect to: the server's own, with its base path.
        site: `http://127.0.0.1:${server.address().port}${base}`,
        state,
        close: () => {
          const done = new Promise((r) => server.close(r));
          server.closeAllConnections();
          return done;
        },
      });
    });
  });
}
