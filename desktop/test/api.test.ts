import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, HireLoopApi, MemorySessionStore, NetworkError, type Fetch } from "../src/core/api.ts";
import { NO_FILTERS } from "../src/core/deck-filters.ts";

interface Call {
  url: string;
  method: string;
  auth: string | null;
  body: unknown;
  redirect: string | undefined;
  credentials: string | undefined;
}

/** A stand-in server: routes "METHOD /path" to a handler that returns [status, body]. */
function server(routes: Record<string, (c: Call) => [number, unknown]>) {
  const calls: Call[] = [];
  const fetch: Fetch = async (url, init) => {
    const u = new URL(url);
    const headers = init.headers as Record<string, string>;
    const call: Call = {
      url,
      method: String(init.method),
      auth: headers.Authorization ?? null,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      redirect: init.redirect,
      credentials: init.credentials,
    };
    calls.push(call);
    const handler = routes[`${call.method} ${u.pathname}`];
    if (!handler) return new Response(JSON.stringify({ detail: "Not Found" }), { status: 404 });
    const [status, body] = handler(call);
    if (status === 204) return new Response(null, { status });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { fetch, calls };
}

const CONFIG: [number, unknown] = [200, { service: "workit-autofill", version: 1, web_url: "http://localhost:3000" }];
const session = (n: number, expires = 0) => ({
  access_token: `a${n}`,
  refresh_token: `r${n}`,
  expires_at: expires,
  email: "me@x.com",
});

test("sign in checks the address first, then keeps the session", async () => {
  const s = server({
    "GET /autofill/config": () => CONFIG,
    "POST /autofill/session": (c) => {
      assert.deepEqual(c.body, { email: "me@x.com", password: "pw" });
      return [200, session(1)];
    },
  });
  const store = new MemorySessionStore();
  const api = new HireLoopApi("http://localhost:8000/", { fetch: s.fetch, sessions: store });
  await api.signIn(" me@x.com ", "pw");
  assert.equal(store.load()?.access_token, "a1");
  assert.ok(s.calls.every((c) => c.redirect === "manual" && c.credentials === "omit"));
  assert.equal(s.calls[1].auth, null);
});

test("a server that isn't HireLoop never gets the password", async () => {
  for (const route of [
    () => [404, { detail: "Not Found" }] as [number, unknown],
    () => [200, "<html>captive portal</html>"] as [number, unknown],
    () => [200, { service: "something-else" }] as [number, unknown],
    () => [200, [1, 2]] as [number, unknown],
  ]) {
    const s = server({ "GET /autofill/config": route, "POST /autofill/session": () => [200, session(1)] });
    const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: new MemorySessionStore() });
    await assert.rejects(api.signIn("me@x.com", "pw"), ApiError);
    assert.ok(!s.calls.some((c) => c.url.endsWith("/autofill/session")));
  }
});

test("wrong password shows the server's sentence", async () => {
  const s = server({
    "GET /autofill/config": () => CONFIG,
    "POST /autofill/session": () => [401, { detail: "Wrong email or password." }],
  });
  const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: new MemorySessionStore() });
  await assert.rejects(api.signIn("me@x.com", "nope"), { status: 401, message: "Wrong email or password." });
});

test("a redirect is refused, never followed", async () => {
  const s = server({ "GET /autofill/config": () => [302, ""] });
  const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: new MemorySessionStore() });
  await assert.rejects(api.config(), /another address/);
});

test("no connection is a NetworkError", async () => {
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
    sessions: new MemorySessionStore(session(1)),
  });
  await assert.rejects(api.me(), NetworkError);
});

test("a 401 refreshes once and retries with the new token", async () => {
  let refreshes = 0;
  const s = server({
    "GET /auth/me": (c) =>
      c.auth === "Bearer a2" ? [200, { id: "u1", email: "me@x.com" }] : [401, { detail: "Expired" }],
    "POST /autofill/session/refresh": (c) => {
      refreshes++;
      assert.deepEqual(c.body, { refresh_token: "r1" });
      return [200, { ...session(2), email: null }];
    },
  });
  const store = new MemorySessionStore(session(1));
  const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: store });
  const [a, b] = await Promise.all([api.me(), api.me()]);
  assert.equal(a.id, "u1");
  assert.equal(b.id, "u1");
  assert.equal(refreshes, 1);
  assert.equal(store.load()?.email, "me@x.com");
});

test("a token about to expire is refreshed before the call", async () => {
  const s = server({
    "POST /autofill/session/refresh": () => [200, session(2, 10_000)],
    "GET /auth/me": (c) => [200, { id: c.auth, email: "x" }],
  });
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1, 1030)),
    now: () => 1000,
  });
  assert.equal((await api.me()).id, "Bearer a2");
});

test("a refused refresh signs out and says so once", async () => {
  let told = 0;
  const s = server({
    "GET /auth/me": () => [401, { detail: "Expired" }],
    "POST /autofill/session/refresh": () => [401, { detail: "Signed out. Sign in again." }],
  });
  const store = new MemorySessionStore(session(1));
  const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: store, onSignedOut: () => told++ });
  await assert.rejects(api.me(), { status: 401 });
  assert.equal(store.load(), null);
  assert.equal(told, 1);
  await assert.rejects(api.me(), { status: 401 });
  assert.equal(told, 1);
});

test("sign out ends the session at the server and here, even offline", async () => {
  const s = server({ "POST /autofill/session/logout": () => [204, null] });
  const store = new MemorySessionStore(session(1));
  await new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: store }).signOut();
  assert.equal(s.calls[0].auth, "Bearer a1");
  assert.equal(store.load(), null);

  const offline = new MemorySessionStore(session(1));
  await new HireLoopApi("http://localhost:8000", {
    fetch: async () => {
      throw new TypeError("offline");
    },
    sessions: offline,
  }).signOut();
  assert.equal(offline.load(), null);
});

test("matches pass Date Posted and ids are one path segment", async () => {
  const s = server({
    "GET /applicants/u%2F1/auto-apply/matches": () => [200, [{ id: "j1", title: "T", company: "C" }]],
    "POST /applicants/u1/applications/j%3F1/pass": () => [200, { job_id: "j?1", stage: "skipped" }],
  });
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1)),
  });
  const list = await api.matches("u/1", 20, 3, {
    ...NO_FILTERS,
    places: ["US-NY"],
    roles: ["software_engineer"],
    workStyles: ["remote", "hybrid"],
    pay: { min: 25, per: "hour" },
    startTerms: ["summer-2027"],
    visa: true,
  });
  assert.equal(list[0].id, "j1");
  assert.match(
    s.calls[0].url,
    /size=20&posted_within=3&location=US-NY&role=software_engineer&work_style=remote&work_style=hybrid&min_pay=25&pay_per=hour&start_term=summer-2027&visa=sponsors$/,
  );
  assert.equal((await api.pass("u1", "j?1")).stage, "skipped");
});

test("an id of . or .. is refused before any request", async () => {
  const s = server({});
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1)),
  });
  await assert.rejects(api.dequeue("u1", ".."), /isn't valid/);
  await assert.rejects(api.pass("u1", "."), /isn't valid/);
  assert.equal(s.calls.length, 0);
});

test("answers that aren't the API's shape are refused", async () => {
  const s = server({ "GET /applicants/u1/auto-apply/matches": () => [200, [{ id: 1 }]] });
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1)),
  });
  await assert.rejects(api.matches("u1"), /couldn't read/);
});

test("validation errors read FastAPI's list", async () => {
  const s = server({
    "POST /applicants/u1/applications": () => [422, { detail: [{ msg: "job_id is not a valid UUID" }] }],
  });
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1)),
  });
  await assert.rejects(api.queue("u1", "x"), { status: 422, message: "job_id is not a valid UUID" });
});

test("signed out: no request leaves", async () => {
  const s = server({});
  const api = new HireLoopApi("http://localhost:8000", { fetch: s.fetch, sessions: new MemorySessionStore() });
  await assert.rejects(api.me(), { status: 401 });
  assert.equal(s.calls.length, 0);
});

test("a logo comes from the user's server, with no token and no redirect", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetch: Fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith("/company-logos/acme.com")) return new Response(png, { headers: { "Content-Type": "image/png" } });
    return new Response(JSON.stringify({ detail: "No logo" }), { status: 404 });
  };
  const api = new HireLoopApi("http://localhost:8000", { fetch, sessions: new MemorySessionStore(session(1)) });
  const logo = await api.logo("Acme.com");
  assert.equal(logo?.type, "image/png");
  assert.deepEqual([...(logo?.bytes ?? [])], [...png]);
  assert.equal(calls[0].url, "http://localhost:8000/company-logos/acme.com");
  const headers = calls[0].init.headers as Record<string, string>;
  assert.equal(headers.Authorization, undefined);
  assert.equal(calls[0].init.redirect, "manual");
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(await api.logo("brightwave.com"), null);
});

test("a domain the server wouldn't take is never put in a path", async () => {
  const calls: string[] = [];
  const fetch: Fetch = async (url) => {
    calls.push(url);
    return new Response("x", { headers: { "Content-Type": "image/png" } });
  };
  const api = new HireLoopApi("http://localhost:8000", { fetch, sessions: new MemorySessionStore() });
  for (const bad of ["../autofill/config", "acme", "acme.com/x", "acme.com?x=1", "-acme.com", "", null, undefined]) {
    assert.equal(await api.logo(bad), null);
  }
  assert.deepEqual(calls, []);
});

test("a logo that isn't one of the server's small image types is none", async () => {
  const answers: Array<() => Response> = [
    () => new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    () => new Response("x", { headers: { "Content-Type": "image/tiff" } }),
    () => new Response(new Uint8Array(512 * 1024 + 1), { headers: { "Content-Type": "image/png" } }),
    () => new Response("x", { headers: { "Content-Type": "image/png", "Content-Length": String(600 * 1024) } }),
    () => new Response(null, { status: 302, headers: { Location: "https://elsewhere.example/a.png" } }),
    () => new Response("", { headers: { "Content-Type": "image/png" } }),
  ];
  for (const answer of answers) {
    const api = new HireLoopApi("http://localhost:8000", {
      fetch: async () => answer(),
      sessions: new MemorySessionStore(),
    });
    assert.equal(await api.logo("acme.com"), null);
  }
  const offline = new HireLoopApi("http://localhost:8000", {
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
    sessions: new MemorySessionStore(),
  });
  assert.equal(await offline.logo("acme.com"), null);
});

test("filter options come from the Jobs page's routes, unchecked values dropped", async () => {
  const s = server({
    "GET /jobs/locations": () => [
      200,
      [
        { code: "US", label: "United States", jobs: 40 },
        { code: "US-CA", label: "California", jobs: 12 },
        { code: "../x", label: "Bad", jobs: 99 },
      ],
    ],
    "GET /jobs/facets": () => [
      200,
      {
        role: [
          { value: "data_scientist", label: "Data Scientist", jobs: 3 },
          { value: "software_engineer", label: "Software Engineer", jobs: 30 },
          { value: "Not A Slug", label: "x", jobs: 1 },
        ],
        start_term: [
          { value: "summer-2027", jobs: 4 },
          { value: "2028", jobs: 1 },
          { value: "someday", jobs: 1 },
        ],
        work_style: [{ value: "remote", jobs: 5 }],
      },
    ],
  });
  const api = new HireLoopApi("http://localhost:8000", {
    fetch: s.fetch,
    sessions: new MemorySessionStore(session(1)),
  });
  const o = await api.filterOptions();
  assert.deepEqual(
    o.places.map((p) => [p.value, p.label]),
    [
      ["US", "United States"],
      ["US-CA", "California, US"],
    ],
  );
  assert.deepEqual(
    o.roles.map((r) => r.value),
    ["software_engineer", "data_scientist"],
  );
  assert.deepEqual(
    o.seasons.map((x) => x.label),
    ["Summer 2027", "2028 (Season Not Stated)"],
  );
  assert.ok(s.calls.every((c) => c.auth === "Bearer a1"));
});
