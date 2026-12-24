// A stand-in HireLoop API and website for the desktop app's end-to-end
// tests (desktop/CLAUDE.md, "Tests"). Node standard library only. It
// answers the routes the app uses the way the real API does
// (backend/app/routers/autofill.py, auth.py, auto_apply.py) and keeps what
// each swipe did, so a test can check it. Not a HireLoop server: nothing
// here is real, and it listens on 127.0.0.1 only.
import http from "node:http";

export const EMAIL = "applicant@example.com";
export const PASSWORD = "correct horse battery staple";
export const APPLICANT = "6f1c2a3e-0000-4000-8000-000000000001";

const day = 86_400_000;
/** A 16 px indigo PNG: the one company logo the stand-in keeps (acmeworks.example). */
export const LOGO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mPwd3tKEmIY1TCqYfhqAABe7noQUGj3EgAAAABJRU5ErkJggg==",
  "base64",
);
const iso = (daysAgo) => new Date(Date.now() - daysAgo * day).toISOString();
const job = (n, company, daysAgo, extra = {}) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title: "Software Engineer",
  company,
  apply_url: `https://jobs.example.com/${company.toLowerCase()}`,
  location_label: "New York, NY",
  work_style: "hybrid",
  job_type: "full_time",
  posted_at: iso(daysAgo),
  match: 90 - n,
  highlights: [
    { text: "Python", met: true },
    { text: "Kotlin", met: false },
  ],
  // The stand-in's own: where the job is and its role, for Location and Role.
  place: "US-NY",
  role: "software_engineer",
  ...extra,
});

/**
 * GET /jobs/locations: New York, California and Texas hold the deck's jobs;
 * twelve more places hold none here, so the list runs past the short list.
 */
const LOCATIONS = [
  { code: "US", label: "United States", jobs: 5 },
  { code: "US-NY", label: "New York", jobs: 3 },
  { code: "US-CA", label: "California", jobs: 1 },
  { code: "US-TX", label: "Texas", jobs: 1 },
  ...[
    "Alberta",
    "Bavaria",
    "Catalonia",
    "Dublin",
    "Essex",
    "Flanders",
    "Galicia",
    "Hesse",
    "Iowa",
    "Jutland",
    "Kent",
  ].map((label, i) => ({ code: `ZZ-${String.fromCharCode(65 + i)}${String.fromCharCode(65 + i)}`, label, jobs: 0 })),
];

export function startStandIn() {
  const state = {
    jobs: [
      job(1, "Acmeworks", 1, {
        salary_min: 120000,
        salary_max: 150000,
        salary_period: "year",
        company_domain: "acmeworks.example",
        start_term: "summer-2027",
      }),
      job(2, "Brightwave", 1, {
        job_type: "internship",
        company_domain: "brightwave.example",
        salary_min: 40,
        salary_max: 45,
        salary_period: "hour",
        start_term: "summer-2027",
        place: "US-CA",
      }),
      job(3, "Cobaltix", 2, { work_style: "remote", sponsors: true, place: "US-TX", role: "data_scientist" }),
      job(4, "Driftline", 9, { work_style: "onsite" }),
      job(5, "Emberly", 10),
    ],
    stages: new Map(),
    tokens: new Map(),
    log: [],
    redirectConfig: false,
    /** Settings > Auto Apply; the experimental Swipe tab on, so the swipe tests see it. */
    autoApply: { submit_for_me: true, tick_terms: true, swipe_deck: true },
    /** The Authorization header each logo request came with ("" for none). */
    logoAuth: [],
    lastMatchesQuery: "",
    /** True: the applications list drops the connection, as a server that can't be reached. */
    applicationsDown: false,
    history: [
      { job: job(20, "Junipera", 4), stage: "applied", added_at: iso(5), applied_at: iso(2) },
      { job: job(21, "Kestrel Labs", 4), stage: "interviewing", added_at: iso(10), applied_at: iso(9) },
      { job: job(22, "Lumenrock", 4), stage: "rejected", added_at: iso(12), applied_at: iso(11) },
      { job: job(23, "Moonfield", 3), stage: "needs_you", added_at: iso(1), applied_at: null },
      { job: job(24, "Northgate", 3), stage: "saved", added_at: iso(2), applied_at: null },
      { job: job(25, "Oakhollow", 3), stage: "in_progress", added_at: iso(2), applied_at: null },
    ],
    webUrl: "",
  };
  let n = 0;
  const issue = () => {
    n++;
    const s = {
      access_token: `access-${n}`,
      refresh_token: `refresh-${n}`,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      email: EMAIL,
    };
    state.tokens.set(s.access_token, s.refresh_token);
    return s;
  };

  const api = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const body = await readBody(req);
    const send = (status, value) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(value === undefined ? "" : JSON.stringify(value));
    };
    const auth = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    state.log.push(`${req.method} ${url.pathname}`);
    const route = `${req.method} ${url.pathname}`;

    // Public, as the real route is (backend/app/routers/company_logos.py):
    // only acmeworks.example has a logo.
    const logo = url.pathname.match(/^\/company-logos\/([^/]+)$/);
    if (req.method === "GET" && logo) {
      state.logoAuth.push(req.headers.authorization ?? "");
      if (logo[1] !== "acmeworks.example") return send(404, { detail: "No logo" });
      res.writeHead(200, { "Content-Type": "image/png", "Content-Length": LOGO_PNG.length });
      return res.end(LOGO_PNG);
    }

    if (route === "GET /autofill/config") {
      if (state.redirectConfig) {
        res.writeHead(302, { Location: "http://127.0.0.1:1/elsewhere" });
        return res.end();
      }
      return send(200, { service: "workit-autofill", version: 1, web_url: state.webUrl, sign_in: ["password"] });
    }
    if (route === "POST /autofill/session") {
      if (body?.email === EMAIL && body?.password === PASSWORD) return send(200, issue());
      return send(401, { detail: "Wrong email or password." });
    }
    if (route === "POST /autofill/session/refresh") {
      for (const [a, r] of state.tokens) {
        if (r === body?.refresh_token) {
          state.tokens.delete(a);
          return send(200, issue());
        }
      }
      return send(401, { detail: "Signed out. Sign in again." });
    }
    if (!state.tokens.has(auth)) return send(401, { detail: "Not signed in." });
    if (route === "POST /autofill/session/logout") {
      state.tokens.clear();
      return send(204);
    }
    if (route === "GET /auth/me") {
      return send(200, {
        id: APPLICANT,
        email: EMAIL,
        full_name: "Test Applicant",
        account_type: "applicant",
        onboarding_completed: true,
      });
    }
    const prefix = `/applicants/${APPLICANT}`;
    if (route === "GET /jobs/locations") {
      return send(200, LOCATIONS);
    }
    if (route === "GET /jobs/facets") {
      return send(200, {
        role: [
          { value: "software_engineer", label: "Software Engineer", jobs: 4 },
          { value: "data_scientist", label: "Data Scientist", jobs: 1 },
        ],
        start_term: [{ value: "summer-2027", jobs: 2 }],
        work_style: [],
      });
    }
    if (!url.pathname.startsWith(prefix)) return send(404, { detail: "Not Found" });
    const rest = url.pathname.slice(prefix.length);
    if (req.method === "GET" && rest === "/auto-apply/settings") {
      return send(200, state.autoApply);
    }
    if (req.method === "GET" && rest === "/auto-apply/matches") {
      const within = Number(url.searchParams.get("posted_within") ?? 14);
      const size = Number(url.searchParams.get("size") ?? 20);
      const any = (key, value) => {
        const wanted = url.searchParams.getAll(key);
        return wanted.length === 0 || wanted.includes(value);
      };
      state.lastMatchesQuery = url.search;
      const list = state.jobs
        .filter((j) => !state.stages.has(j.id))
        .filter((j) => Date.now() - Date.parse(j.posted_at) <= within * day)
        .filter((j) => any("work_style", j.work_style) && any("job_type", j.job_type))
        .filter((j) => url.searchParams.get("visa") !== "sponsors" || j.sponsors)
        .filter((j) => {
          const places = url.searchParams.getAll("location");
          return places.length === 0 || places.some((p) => j.place === p || j.place.startsWith(`${p}-`));
        })
        .filter((j) => any("role", j.role) && any("start_term", j.start_term))
        .filter((j) => {
          const min = Number(url.searchParams.get("min_pay") ?? 0);
          if (!min) return true;
          return j.salary_period === url.searchParams.get("pay_per") && (j.salary_max ?? j.salary_min ?? 0) >= min;
        })
        .slice(0, size);
      return send(200, list);
    }
    if (req.method === "POST" && rest === "/applications") {
      const id = body?.job_id;
      if (!state.jobs.some((j) => j.id === id)) return send(404, { detail: "That job closed." });
      const now = state.stages.get(id);
      if (!now || now === "saved") state.stages.set(id, "queued");
      return send(200, { job_id: id, stage: state.stages.get(id) });
    }
    if (req.method === "GET" && rest === "/applications") {
      if (state.applicationsDown) return req.socket.destroy();
      const mine = [...state.stages].map(([id, stage]) => ({
        job: state.jobs.find((j) => j.id === id),
        stage,
        added_at: iso(0),
        applied_at: null,
      }));
      return send(200, [...state.history, ...mine]);
    }
    const m = rest.match(/^\/applications\/([^/]+)(\/pass)?$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      if (req.method === "POST" && m[2]) {
        if (!state.stages.has(id)) state.stages.set(id, "skipped");
        return send(200, { job_id: id, stage: state.stages.get(id) });
      }
      if (req.method === "DELETE" && m[2]) {
        if (state.stages.get(id) === "skipped") state.stages.delete(id);
        return send(204);
      }
      if (req.method === "DELETE") {
        if (state.stages.get(id) === "queued") state.stages.delete(id);
        return send(204);
      }
    }
    return send(404, { detail: "Not Found" });
  });

  // The website: a page with a same-site link, a link to another site and a
  // window.open, enough to check the HireLoop tab keeps to the website.
  const web = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    const heading = url.pathname === "/jobs" ? "<h1 id=jobs>Jobs page</h1>" : "<h1 id=home>HireLoop website home</h1>";
    res.end(`<!doctype html><title>HireLoop website</title>
      ${heading}
      <a id=same href="/jobs">Jobs</a>
      <a id=away href="https://elsewhere.example.com/post">Another site</a>
      <button id=popup onclick="window.open('https://popup.example.com/')">Pop</button>`);
  });

  return new Promise((resolve) => {
    api.listen(0, "127.0.0.1", () => {
      web.listen(0, "127.0.0.1", () => {
        const apiUrl = `http://127.0.0.1:${api.address().port}`;
        const webUrl = `http://127.0.0.1:${web.address().port}`;
        state.webUrl = webUrl;
        resolve({
          apiUrl,
          webUrl,
          state,
          close: () => {
            const done = Promise.all([new Promise((r) => api.close(r)), new Promise((r) => web.close(r))]);
            api.closeAllConnections();
            web.closeAllConnections();
            return done;
          },
        });
      });
    });
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : null);
      } catch {
        resolve(null);
      }
    });
  });
}
